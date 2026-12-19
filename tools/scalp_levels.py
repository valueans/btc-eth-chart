"""Scalp levels for the BTC & ETH wave map.
Input: candles.json where 1H and 15m rows are [open, high, low, close, volume].
Prints, per coin: volume profile (POC, VAH, VAL, HVN, LVN) from the last 96 1H bars
(volume spread evenly over each bar's high-low range, an approximation), and
liquidity pools from 15m and 1H swing points: equal highs/lows and untaken swing
extremes (stops usually sit just beyond them). Usage: python3 -I scalp_levels.py candles.json
"""
import json, sys
CFG = {"BTCUSDT": {"bin": 50, "bin24": 25, "tol": 35, "near": 0.03}, "ETHUSDT": {"bin": 2, "bin24": 1, "tol": 1.6, "near": 0.035}}

def profile(rows, b):
    vol = {}
    for o, h, l, c, v in rows:
        lo, hi = int(l // b), int(h // b)
        n = hi - lo + 1
        for k in range(lo, hi + 1):
            vol[k] = vol.get(k, 0) + v / n
    ks = sorted(vol)
    poc = max(ks, key=lambda k: vol[k])
    total, acc, lo, hi = sum(vol.values()), vol[poc], poc, poc
    while acc < 0.7 * total:
        up, dn = vol.get(hi + 1, 0), vol.get(lo - 1, 0)
        if up >= dn: hi += 1; acc += up
        else: lo -= 1; acc += dn
    mean = total / len(ks)
    sm = {k: sum(vol.get(k + d, 0) for d in (-1, 0, 1)) / 3 for k in ks}
    hvn = [k for k in ks[1:-1] if sm[k] >= sm.get(k - 1, 0) and sm[k] >= sm.get(k + 1, 0) and sm[k] > 1.25 * mean and abs(k - poc) > 2]
    lvn = [k for k in ks[2:-2] if sm[k] <= sm[k - 1] and sm[k] <= sm[k + 1] and sm[k] < 0.6 * mean]
    def thin(cands, key, rev):
        cands = sorted(cands, key=key, reverse=rev); kept = []
        for k in cands:
            if all(abs(k - q) > 3 for q in kept): kept.append(k)
        return kept[:3]
    hvn = thin(hvn, lambda k: sm[k], True); lvn = thin(lvn, lambda k: sm[k], False)
    mid = lambda k: round((k + 0.5) * b, 2)
    return {"POC": mid(poc), "VAH": round((hi + 1) * b, 2), "VAL": round(lo * b, 2),
            "HVN": [mid(k) for k in hvn], "LVN": [mid(k) for k in lvn]}

def swings(rows, w=3):
    hs, ls = [], []
    for i in range(w, len(rows) - w):
        h, l = rows[i][1], rows[i][2]
        if all(h >= rows[j][1] for j in range(i - w, i + w + 1)): hs.append((i, h))
        if all(l <= rows[j][2] for j in range(i - w, i + w + 1)): ls.append((i, l))
    return hs, ls

def pools(rows, tol, name):
    hs, ls = swings(rows)
    out = []
    for side, pts in (("high", hs), ("low", ls)):
        for i, p in pts:
            after = rows[i + 1:]
            taken = any((r[1] > p if side == "high" else r[2] < p) for r in after)
            if taken: continue
            eq = [q for j, q in pts if j != i and abs(q - p) <= tol]
            out.append({"side": side, "p": p, "equal": len(eq), "tf": name})
    return out

d = json.load(open(sys.argv[1]))
for sym, cfg in CFG.items():
    h1 = d[sym]["1H"]["c"]; m15 = d[sym]["15m"]["c"]
    last = m15[-1][3]
    vp = profile(h1[-96:], cfg["bin"])
    vp24 = profile(m15[-96:], cfg["bin24"])
    near = lambda p: abs(p - last) / last <= cfg["near"]
    pl = [x for x in pools(m15, cfg["tol"], "15m") + pools(h1[-96:], cfg["tol"], "1H") if near(x["p"])]
    pl.sort(key=lambda x: -x["p"])
    print(json.dumps({"sym": sym, "last": last, "vp_4d_1H": vp, "vp_24h_15m": vp24, "pools": pl}))
