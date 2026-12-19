"""Adds the larger-degree count (cycle top -> 1-2-3-4-5 -> A-B-C) and the C-leg paths to analysis.json.
Usage: python3 -I big_count.py analysis.json   (idempotent: replaces earlier larger-degree entries)"""
import json, sys
H = 43200000  # place a point mid-bar on Bitget's 16:00 UTC daily candles
T5, II, CT, DN = 1797811200000, 1798329600000, 1800576000000, 1799539200000
BIG = {
 "BTCUSDT": {
  "waves": [("Top",126173.6,1759766400000,"above","big"),("1",101668.1,1760112000000,"below","big"),("2",116350.6,1761494400000,"above","big"),
            ("3",59900.5,1770307200000,"below","big"),("a",82799,1777996800000,"above","small"),("b",57770,1782835200000,"below","small"),("4",87373,1790006400000,"above","big")],
  "paths": [{"name":"Primary 60%: C runs to 52,766+","style":"solid","pts":[{"t":T5,"p":48780,"label":"i","pos":"above"},{"t":II,"p":45600,"label":"ii","pos":"below"},{"t":CT,"p":52766,"label":"C","text":"C = A 52,766 · 1.618 A 59,122","pos":"above"}]},
            {"name":"Alt 40%: C ends early","style":"dashed","pts":[{"t":T5+86400000,"p":49500,"label":"C?","text":"C ends 48,720–50,205","pos":"above"},{"t":DN,"p":44000,"text":"then lower","pos":"below"}]}],
  "big_zones": [{"from":55000,"to":56000,"label":"Bear view: C top 55–56k"}],
  "count_big": [["Top","126,173.6","Oct 6–7, 2025: cycle high"],["1","101,668.1","Oct 10, 2025 crash low"],["2","116,350.6","Oct 27, 2025"],
                ["3","59,900.5","Feb 5–6, 2026"],["4","87,373","Sep 21–22, 2026. Expanded flat: a 82,799 (May), b 57,770 (Jul), c 87,373"],
                ["5","40,791.6","Dec 4–5, 2026: end of the decline"],["A","51,075.5","Dec 9"],["B","42,482.4","Dec 16 (a 45,625 · b 48,719.9)"],
                ["C","Running","60%: the (1)–(5) below is only wave i of C, so C reaches C = A 52,766, maybe 1.618 A 59,122. 40%: C ends early at 48,720–50,205. Bear view: C tops at 55–56k at most."]]},
 "ETHUSDT": {
  "waves": [("Top",4956.31,1756051200000,"above","big"),("1",3405.79,1760112000000,"below","big"),("2",4289.22,1760371200000,"above","big"),
            ("3",1737.6,1770307200000,"below","big"),("a",2463,1776441600000,"above","small"),("b",1504.11,1780675200000,"below","small"),("4",2806.73,1790006400000,"above","big")],
  "paths": [{"name":"Primary 60%: C runs to 1,788","style":"solid","pts":[{"t":T5,"p":1616,"label":"i","pos":"above"},{"t":II,"p":1460,"label":"ii","pos":"below"},{"t":CT,"p":1788,"label":"C","text":"C = 1.618 A 1,788 (C = A 1,603)","pos":"above"}]},
            {"name":"Alt 40%: C ends early","style":"dashed","pts":[{"t":T5+86400000,"p":1650,"label":"C?","text":"C ends 1,603–1,705","pos":"above"},{"t":DN,"p":1400,"text":"then lower","pos":"below"}]}],
  "big_zones": [{"from":1718,"to":1752,"label":"Bear view: C top 1,720–1,750"}],
  "count_big": [["Top","4,956.31","Aug 24–25, 2025: cycle high"],["1","3,405.79","Oct 10, 2025 crash low"],["2","4,289.22","Oct 13–14, 2025"],
                ["3","1,737.6","Feb 5–6, 2026"],["4","2,806.73","Sep 21–22, 2026. Expanded flat: a 2,463 (Apr), b 1,504.11 (Jun), c 2,806.73"],
                ["5","1,242.12","Dec 4–5, 2026: end of the decline"],["A","1,541.38","Dec 9"],["B","1,303.65","Dec 16 (a 1,410.62 · b 1,497.42)"],
                ["C","Running","60%: the (1)–(5) below is only wave i of C, so C reaches 1.618 A 1,788 (C = A 1,603 is already close). 40%: C ends early at 1,603–1,705. Bear view: C tops at 1,720–1,750 at most."]]}}
a = json.load(open(sys.argv[1]))
for sym, b in BIG.items():
    x = a["assets"].get(sym)
    if not x: continue
    first5 = min((w["t"] for w in x["waves"] if w["label"] == "5"), default=None)
    keep = [w for w in x["waves"] if first5 is None or w["t"] >= first5]
    x["waves"] = [{"t": t + H, "p": p, "label": l, "pos": pos, "deg": d} for l, p, t, pos, d in b["waves"]] + keep
    x["paths"], x["big_zones"], x["count_big"] = b["paths"], b["big_zones"], b["count_big"]
json.dump(a, open(sys.argv[1], "w"), ensure_ascii=False, indent=1)
print("ok", {s: len(a["assets"][s]["waves"]) for s in a["assets"]})
