"""Paper-trade log for the wave map (trades.json). Rules are in trades.json "rules".

Usage (run with python3 -I from any folder; paths are arguments):
  trades.py update  trades.json candles.json      trigger, fill and close trades on closed 15m candles, set marks
  trades.py add     trades.json setup.json        add a pending setup (JSON object, fields below)
  trades.py cancel  trades.json ID "reason" [ISO]  cancel a pending setup (plan replaced or no longer valid)
  trades.py stop    trades.json ID PRICE "reason" [ISO]  move the stop of an open trade (only when the map moves it)
  trades.py close   trades.json ID PRICE "reason" ISO    close the rest of an open trade by hand (only for a published manual exit)
  trades.py summary trades.json

Setup fields: coin (BTCUSDT...), side (long|short), setup (name), published (ISO, when the map published it),
  trigger {text, tf "15m"|"1H", op "<"|">", level, touch [lo, hi] or null},
  stop, targets [tp1, tp2, ...], close_rule {text, tf, op, level} or null,
  cancel {text, tf, op, level} or null, expires (ISO) or null.
Times are ISO UTC "YYYY-MM-DDTHH:MMZ" and mean the close time of the candle that confirmed the event.
"""
import json, sys, datetime as dt

Q = 900000  # 15m in ms
H = 3600000


def ms(s):
    return int(dt.datetime.strptime(s.replace('Z', ''), '%Y-%m-%dT%H:%M').replace(tzinfo=dt.timezone.utc).timestamp() * 1000)


def iso(m):
    return dt.datetime.fromtimestamp(m / 1000, dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ')


def load(p):
    return json.load(open(p))


def dump(d, p):
    json.dump(d, open(p, 'w'), indent=1, ensure_ascii=False)


def cmp(v, op, lvl):
    return v < lvl if op == '<' else v > lvl


def bars15(C, coin):
    d = C[coin]['15m']
    fetched = ms(C['fetched'][:16] + 'Z') if len(C['fetched']) > 17 else ms(C['fetched'])
    out = []
    for i, b in enumerate(d['c']):
        t = d['t0'] + i * d['step']
        out.append({'t': t, 'end': t + Q, 'o': b[0], 'h': b[1], 'l': b[2], 'c': b[3], 'closed': t + Q <= fetched})
    return out


def rule_hit(rule, bar):
    """Close-based rule on a closed 15m bar. A 1H rule is checked only on the hour's last 15m bar."""
    if not rule:
        return False
    if rule['tf'] == '1H' and (bar['t'] % H) != H - Q:
        return False
    return cmp(bar['c'], rule['op'], rule['level'])


def stats(T, acct, mark=None):
    """Realized and unrealized P&L in USDT, fees included; R before fees."""
    if T['status'] not in ('open', 'closed'):
        return None
    sgn = 1 if T['side'] == 'long' else -1
    e, q, fee = T['entry'], T['qty'], acct['fee_side']
    risk = abs(e - T['stop0'])
    done = sum(f['frac'] for f in T['fills'])
    real = sum(q * f['frac'] * ((f['p'] - e) * sgn - f['p'] * fee) for f in T['fills']) - q * done * e * fee
    rR = sum(f['frac'] * (f['p'] - e) * sgn for f in T['fills']) / risk
    rem = max(0.0, 1 - done)
    unr = uR = 0.0
    if rem > 1e-9 and mark is not None:
        unr = q * rem * ((mark - e) * sgn - e * fee - mark * fee)
        uR = rem * (mark - e) * sgn / risk
    return {'realized': real, 'unrealized': unr, 'R_realized': rR, 'R_open': uR, 'open_frac': rem}


def update(tp, cp):
    D, C = load(tp), load(cp)
    acct = D['account']
    D.setdefault('marks', {})
    for coin in {t['coin'] for t in D['trades']} | set(D['marks']):
        if coin in C:
            b = bars15(C, coin)
            t = iso(min(b[-1]['end'], ms(C['fetched'][:16] + 'Z')))
            old = D['marks'].get(coin)
            if not old or ms(old['t']) <= ms(t):  # never replace a newer mark with older candles
                D['marks'][coin] = {'p': b[-1]['c'], 't': t}
    for T in D['trades']:
        if T['status'] not in ('pending', 'open') or T['coin'] not in C:
            continue
        sgn = 1 if T['side'] == 'long' else -1
        start = ms(T.get('checked') or T['published'])
        bl = bars15(C, T['coin'])
        if bl and bl[0]['t'] > start:
            print('WARNING %s: candles start %s, after last check %s; bars in between were not checked' % (T['id'], iso(bl[0]['t']), iso(start)))
        for b in bl:
            if not b['closed'] or b['end'] <= start:
                continue
            T['checked'] = iso(b['end'])
            if T['status'] == 'pending':
                if T.get('expires') and b['end'] > ms(T['expires']):
                    T['status'] = 'cancelled'; T['cancel_why'] = 'expired'; T['cancel_t'] = T['expires']; break
                if T.get('cancel') and rule_hit(T['cancel'], b):
                    T['status'] = 'cancelled'; T['cancel_why'] = T['cancel']['text']; T['cancel_t'] = iso(b['end']); break
                tr = T['trigger']
                if tr.get('touch') and not T.get('touched_t'):
                    lo, hi = tr['touch']
                    if b['h'] >= lo and b['l'] <= hi:
                        T['touched_t'] = iso(b['end'])
                if (not tr.get('touch') or T.get('touched_t')) and rule_hit(tr, b):
                    T['status'] = 'open'; T['entry'] = b['c']; T['entry_t'] = iso(b['end'])
                    T['stop0'] = T['stop']
                    T['qty'] = round(acct['risk_usd'] / abs(b['c'] - T['stop']), 6)
                    T['fills'] = []; T['hit'] = [False] * len(T['targets'])
                    if (T['stop'] - b['c']) * sgn >= 0:  # stop already through the entry: no trade
                        T['status'] = 'cancelled'; T['cancel_why'] = 'entry beyond stop'; T['cancel_t'] = iso(b['end'])
                        break
                continue
            # open trade: stop first (worst case), then targets, then the close rule
            rem = 1 - sum(f['frac'] for f in T['fills'])
            if (b['l'] <= T['stop']) if sgn > 0 else (b['h'] >= T['stop']):
                T['fills'].append({'t': iso(b['end']), 'p': T['stop'], 'frac': round(rem, 6), 'why': 'stop'})
                T['status'] = 'closed'; T['exit_t'] = iso(b['end']); break
            n = len(T['targets'])
            for i, tpx in enumerate(T['targets']):
                if not T['hit'][i] and ((b['h'] >= tpx) if sgn > 0 else (b['l'] <= tpx)):
                    T['hit'][i] = True
                    T['fills'].append({'t': iso(b['end']), 'p': tpx, 'frac': round(1 / n, 6), 'why': 'TP%d' % (i + 1)})
            if all(T['hit']):
                T['status'] = 'closed'; T['exit_t'] = iso(b['end']); break
            if rule_hit(T.get('close_rule'), b):
                rem = 1 - sum(f['frac'] for f in T['fills'])
                T['fills'].append({'t': iso(b['end']), 'p': b['c'], 'frac': round(rem, 6), 'why': T['close_rule']['text']})
                T['status'] = 'closed'; T['exit_t'] = iso(b['end']); break
    new = C['fetched'][:16] + 'Z' if len(C['fetched']) > 17 else C['fetched']
    if not D.get('asof') or ms(D['asof']) < ms(new):
        D['asof'] = new
    dump(D, tp)
    summary(tp)


def summary(tp):
    D = load(tp); acct = D['account']
    real = unr = R = 0.0; wins = n = 0
    for T in D['trades']:
        m = D.get('marks', {}).get(T['coin'], {}).get('p')
        s = stats(T, acct, m)
        if not s:
            print('%-4s %-8s %-5s %-10s %s' % (T['id'], T['coin'], T['side'], T['status'], T['setup']))
            continue
        real += s['realized']; unr += s['unrealized']; R += s['R_realized']
        if T['status'] == 'closed':
            n += 1; wins += s['realized'] > 0
        print('%-4s %-8s %-5s %-7s entry %s stop %s TP %s | realized %+.2f (%+.2fR) unrealized %+.2f' % (
            T['id'], T['coin'], T['side'], T['status'], T['entry'], T['stop'], '/'.join(map(str, T['targets'])),
            s['realized'], s['R_realized'], s['unrealized']))
    print('Closed %d, wins %d, realized %+.2f USDT (%+.2fR), unrealized %+.2f, balance %.2f, equity %.2f' % (
        n, wins, real, R, unr, acct['start'] + real, acct['start'] + real + unr))


def find(D, i):
    return next(t for t in D['trades'] if t['id'] == i)


def main(a):
    cmd, tp = a[1], a[2]
    if cmd == 'update':
        return update(tp, a[3])
    if cmd == 'summary':
        return summary(tp)
    D = load(tp)
    if cmd == 'add':
        s = load(a[3])
        for k in ('coin', 'side', 'setup', 'published', 'trigger', 'stop', 'targets'):
            assert k in s, 'missing ' + k
        assert s['side'] in ('long', 'short') and s['targets'], 'bad side or targets'
        s['id'] = 'T%d' % (1 + max([int(t['id'][1:]) for t in D['trades']] or [0]))
        s['status'] = 'pending'; s.setdefault('close_rule', None); s.setdefault('cancel', None)
        D['trades'].append(s); print('added', s['id'])
    elif cmd == 'cancel':
        T = find(D, a[3]); assert T['status'] == 'pending', 'only pending setups can be cancelled'
        T['status'] = 'cancelled'; T['cancel_why'] = a[4]; T['cancel_t'] = a[5] if len(a) > 5 else D.get('asof')
    elif cmd == 'stop':
        T = find(D, a[3]); assert T['status'] == 'open'
        T.setdefault('stop_moves', []).append({'t': a[6] if len(a) > 6 else D.get('asof'), 'from': T['stop'], 'to': float(a[4]), 'why': a[5]})
        T['stop'] = float(a[4])
    elif cmd == 'close':
        T = find(D, a[3]); assert T['status'] == 'open'
        rem = 1 - sum(f['frac'] for f in T['fills'])
        T['fills'].append({'t': a[6], 'p': float(a[4]), 'frac': round(rem, 6), 'why': a[5]})
        T['status'] = 'closed'; T['exit_t'] = a[6]
    dump(D, tp)


if __name__ == '__main__':
    main(sys.argv)
