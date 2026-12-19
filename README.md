# BTC & ETH wave map

Static page with BTC and ETH perp charts (Bitget USDT-M): Elliott wave labels, support and resistance, Fib targets, invalidations, a trade plan and scalp levels.

- `index.html`, `app.js`: the page. The chart is drawn on a canvas, no libraries.
- `analysis.json`: counts, levels and plans, updated daily.
- `candles.json`: candle snapshot used until live data arrives.
- Live data: Bitget public REST and WebSocket, straight from the browser.
- `tools/scalp_levels.py`: rebuilds the volume profile and liquidity levels from `candles.json`.

Probabilities, not certainty. Not financial advice.
