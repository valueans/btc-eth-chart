# BTC & ETH wave map

Static page with BTC and ETH perp charts (Bitget USDT-M): Elliott wave labels, support and resistance, Fib targets, invalidations, a trade plan and scalp levels.

- `index.html`, `app.js`: the page. The chart is drawn on a canvas, no libraries.
- `analysis.json`: counts, levels and plans, updated daily.
- `candles.json`: candle snapshot used until live data arrives.
- Live data: Bitget public REST and WebSocket, straight from the browser.
- `tools/scalp_levels.py`: rebuilds the volume profile and liquidity levels from `candles.json`.

Probabilities, not certainty. Not financial advice.

## Trades tab
- `trades.json`: paper-trade log (10,000 USDT paper account, 100 USDT risk per trade). Paper trades only, not anyone's real positions.
- `trades.js`: the Trades tab. Open trades are marked live from Bitget (OKX if Bitget is unreachable).
- `tools/trades.py`: the engine. The candle workflow runs `update` every 30 minutes, which triggers, stops and takes profit on logged setups. New setups come from the wave map and are pushed by hand.
