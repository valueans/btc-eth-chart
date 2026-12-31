// Wave map for crypto and gold. Candles and axes: TradingView Lightweight Charts (lw.js, Apache-2.0).
{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='wavemap.v1';
let st={sym:'BTCUSDT',tf:'4H',layers:{waves:true,levels:true,fib:true,plan:false}};
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s&&typeof s==='object')Object.assign(st,s)}catch(e){}
if(!st.layers||typeof st.layers!=='object')st.layers={waves:true,levels:true,fib:true,plan:false,scalp:true};
if(st.layers.scalp===undefined)st.layers.scalp=true;
if(st.layers.inv===undefined)st.layers.inv=true;
// ?sym=ETHUSDT&tf=15m opens that chart (handy for links).
try{const q=new URLSearchParams(location.search);if(q.get('sym'))st.sym=q.get('sym').toUpperCase();if(q.get('tf'))st.tf=q.get('tf')}catch(e){}
st.layers.plan=false; // the My plan layer was removed (paper trades live on the Trades tab)
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let A=null,C=null,live={},liveOK=null,col={};
// Drawing tools were removed; clear any drawings saved by earlier versions.
try{Object.keys(localStorage).filter(k=>k.indexOf('wavemap.draw.')===0).forEach(k=>localStorage.removeItem(k))}catch(e){}
const fmt=(v,dp)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp});
const when=t=>new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});

// Chart: TradingView Lightweight Charts for candles, axes, crosshair, pan and zoom.
// Waves, zones and labels are drawn on a canvas overlay that follows the chart.
const LW=window.LightweightCharts;
function colours(){
 const p=$('probe'),out={};
 for(const n of ['bg','ink','mute','line','panel','acc','up','dn','res','sup','fib','inv','stop','tp','entry','liq','vp','wbig','wmid','wsmall']){
  p.style.color=`var(--${n})`;out[n]=getComputedStyle(p).color||'#888';
 }
 col=out;
}
const DC=d=>d==='big'?col.wbig:d==='small'?col.wsmall:col.wmid,PD=q=>q.deg||(q.big?'big':q.sub?'small':'mid'),ALT=p=>p.style==='dashed'||/^alt/i.test(p.name||'');
const TG={big:'1D',mid:'4H',small:'15m'};
const degSet=()=>{st.deg=st.deg||{};if(!st.deg[st.tf])st.deg[st.tf]=hiTF()?{big:true,mid:false,small:false}:{big:true,mid:true,small:true};return st.deg[st.tf]};
const degOn=d=>degSet()[d||'mid']!==false;
const rgba=(c,a)=>{const m=String(c).match(/[\d.]+/g);return m&&m.length>=3?`rgba(${m[0]},${m[1]},${m[2]},${a})`:c};
function bars(sym,tf){
 if(live[sym+tf])return live[sym+tf];
 const d=C&&C[sym]&&C[sym][tf];if(!d)return[];
 return d.c.map((k,i)=>({t:d.t0+i*d.step,o:k[0],h:k[1],l:k[2],c:k[3]}));
}
const STEP={'1W':6048e5,'1D':864e5,'4H':144e5,'1H':36e5,'15m':9e5,'5m':3e5,'1m':6e4};
let vStrokes=[],wavePos=[],pathPos=[],chart=null,cs=null,extra=[],plines=[],grid={t0:0,step:9e5,n:0,b:[]},ov=null,octx=null,dirty=true,lastKey='',resetNext=true;
const sec=ms=>Math.round(ms/1000);
const ALLTF=['1W','1D','4H','1H','15m','5m','1m'];
// 1m/5m: fast charts with their own micro count, S/R and scalp lines (asset.ltf in analysis.json).
const LTF=()=>st.tf==='5m'||st.tf==='1m';
const SCTF=()=>['1H','15m','5m','1m'].includes(st.tf);
const HTF=()=>st.tf==='1W'||st.tf==='1D'||st.tf==='4H';
function asset0(){const a=A.assets[st.sym];if(HTF()&&a.htf)return {...a,...a.htf};if(!LTF()||!a.ltf)return a;const o={...a,...a.ltf};o.scalp=a.scalp?{...a.scalp,zones:(a.ltf.scalp_zones||a.scalp.zones||[]).filter(z=>!z.tfs||z.tfs.includes(st.tf))}:null;return o}
// One shared scenario per coin (a.sc): the same projected points, target zones and alternates on every timeframe.
// Points are placed k steps to the right of the last candle, so the path keeps its shape at any zoom.
function asset(){const o=asset0(),sc=A.assets[st.sym].sc;if(!sc)return o;const b=bars(st.sym,st.tf);if(!b.length)return o;
 const step=STEP[st.tf]||9e5,G=HTF()?({'1W':2,'1D':3,'4H':5}[st.tf]||3):({'5m':48,'1m':90}[st.tf]||Math.max(5,Math.round(Math.min(b.length,600)*0.05))),L=b[b.length-1].t,T=k=>L+Math.round(k*G)*step;
 const lv=x=>(!x.tfs||x.tfs.includes(st.tf))&&(!LTF()||x.tfs||x.k<=2)&&(!x.sub||((SCTF()||!hiTF())&&degOn('mid')))&&(!x.big||hiTF()||degOn('big'))&&(degOn(PD(x))||(x.also&&degOn(x.also)));
      const bl=x=>!degOn(PD(x))&&x.also&&x.blabel?{...x,label:x.blabel}:(x.tfl&&x.tfl[st.tf]?{...x,label:x.tfl[st.tf]}:x);
 return {...o,fibs:((f)=>f&&degOn(f.deg)?f:null)((sc.fib_tf&&sc.fib_tf[st.tf])||sc.fib),projection:sc.proj.filter(lv).map(bl).map(q=>({...q,t:T(q.k)})),proj_zones:sc.zones.filter(z=>lv({...z,k:z.k1})).map(z=>({...z,t1:T(z.k1),t2:T(z.k2)})),
  paths:(sc.alts||[]).filter(p=>degOn(p.deg||'mid')).map(p=>({...p,tfs:[st.tf],pts:p.pts.map(q=>({label:'',...q,t:T(q.k)}))}))}}
const tfsOf=a=>(a&&a.tfs)||['1D','4H','1H','15m'];
const hiTF=()=>st.tf==='1W'||st.tf==='1D';
// Time <-> bar index using the real candle times, so gaps in exchange history don't shift labels.
const tAt=i=>{const b=grid.b,n=b.length;if(!n)return grid.t0+i*grid.step;if(i<0)return b[0].t+i*grid.step;if(i>=n)return b[n-1].t+(i-n+1)*grid.step;return b[i].t};
function idx(ms){const b=grid.b,n=b.length;if(!n)return(ms-grid.t0)/grid.step;
 if(ms<=b[0].t)return(ms-b[0].t)/grid.step;if(ms>=b[n-1].t)return n-1+(ms-b[n-1].t)/grid.step;
 let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(b[m].t<=ms)lo=m;else hi=m}
 return lo+(ms-b[lo].t)/(b[hi].t-b[lo].t)}
const snap=ms=>tAt(Math.round(idx(ms)));
const floorT=ms=>tAt(Math.floor(idx(ms)+1e-9));
function lineStyle(k){return k==='fib'?2:(k==='tp'||k==='entry'||k==='liq'||k==='vp')?1:0}
// Support/resistance: colour follows the last CLOSED candle of the timeframe on screen. A level above that
// close is resistance (red), below it support (green); a wick through that closes back changes nothing.
const TFMS={'1m':6e4,'5m':3e5,'15m':9e5,'1H':36e5,'4H':144e5,'1D':864e5,'1W':6048e5};
function refClose(){const b=bars(st.sym,st.tf);if(!b.length)return null;const step=TFMS[st.tf]||9e5,now=Date.now();
 for(let i=b.length-1;i>=0;i--)if(b[i].t+step<=now)return b[i].c;return b[b.length-1].c}
const isSR=k=>k==='res'||k==='sup';
const srKind=(l,rc)=>!isSR(l.kind)||rc==null?l.kind:(l.p>=rc?'res':'sup');
// Labels without the old "broken / taken / now support" notes, which go stale as price moves.
function srLabel(s){s=String(s).replace(/\s*\([^)]*UTC[^)]*\)/g,'');s=s.split(/:\s|\s·\s/)[0];
 return s.replace(/\bMain res\b/i,'Main level').replace(/,?\s*now (support|resistance)\b/i,'').trim()}
// Only major levels: when the analysis marks levels major, the rest are hidden. Dead lines (a count already invalidated) are hidden.
function mainLevels(a){const L=a.levels||[];const flagged=L.some(l=>l.major===true);
 return L.filter(l=>!l.dead&&!(l.kind==='inv'&&/\bdied\b|\bdead\b/i.test(l.label))&&(!isSR(l.kind)||!flagged||l.major===true))}
function prio(k){return {inv:0,stop:0,res:1,sup:1,entry:2,tp:2,fib:3,liq:4,vp:5}[k]??6}
// Live scalp levels: volume profile and liquidity pools computed in the browser from Bitget candles,
// the same method as tools/scalp_levels.py. Used when the written scalp levels are over 90 minutes old.
const autoSc={};let autoT=0;
const nice=x=>{const m=10**Math.floor(Math.log10(x));return [1,2,2.5,5,10].map(k=>k*m).find(v=>v>=x)};
function vprof(rows,b){
 const vol=new Map();for(const r of rows){const lo=Math.floor(r.l/b),hi=Math.floor(r.h/b),n=hi-lo+1;for(let k=lo;k<=hi;k++)vol.set(k,(vol.get(k)||0)+r.v/n)}
 const ks=[...vol.keys()].sort((x,y)=>x-y);if(ks.length<5)return null;const g=k=>vol.get(k)||0;
 let poc=ks[0];for(const k of ks)if(g(k)>g(poc))poc=k;
 const total=ks.reduce((s,k)=>s+g(k),0);let acc=g(poc),lo=poc,hi=poc;
 while(acc<0.7*total){const up=g(hi+1),dn=g(lo-1);if(up>=dn){hi++;acc+=up}else{lo--;acc+=dn}}
 const mean=total/ks.length,sm=k=>(g(k-1)+g(k)+g(k+1))/3;
 const thin=(c,f)=>{c.sort(f);const kept=[];for(const k of c)if(kept.every(q=>Math.abs(k-q)>3))kept.push(k);return kept.slice(0,2)};
 const hvn=thin(ks.slice(1,-1).filter(k=>sm(k)>=sm(k-1)&&sm(k)>=sm(k+1)&&sm(k)>1.25*mean&&Math.abs(k-poc)>2),(x,y)=>sm(y)-sm(x));
 const lvn=thin(ks.slice(2,-2).filter(k=>sm(k)<=sm(k-1)&&sm(k)<=sm(k+1)&&sm(k)<0.6*mean),(x,y)=>sm(x)-sm(y));
 const mid=k=>(k+0.5)*b;
 return{POC:mid(poc),VAH:(hi+1)*b,VAL:lo*b,HVN:hvn.map(mid),LVN:lvn.map(mid)};
}
function lpools(rows,tol,w=3){
 const hs=[],ls=[];
 for(let i=w;i<rows.length-w;i++){let H=true,L=true;for(let j=i-w;j<=i+w;j++){if(rows[j].h>rows[i].h)H=false;if(rows[j].l<rows[i].l)L=false}
  if(H)hs.push([i,rows[i].h]);if(L)ls.push([i,rows[i].l])}
 const out=[];
 for(const [side,pts] of [['high',hs],['low',ls]])for(const [i,p] of pts){
  if(rows.slice(i+1).some(r=>side==='high'?r.h>p:r.l<p))continue;
  out.push({side,p,eq:pts.filter(([j,q])=>j!==i&&Math.abs(q-p)<=tol).length})}
 return out;
}
function buildAuto(sym,h1,m15){
 const last=m15[m15.length-1].c,b=nice(last*0.001),tol=last*0.00075,near=p=>Math.abs(p-last)/last<=0.03,out=[];
 const v4=vprof(h1.slice(-96),b),v24=vprof(m15.slice(-96),b/2);
 if(v24){out.push({p:v24.POC,kind:'vp',label:'24h POC'},{p:v24.VAH,kind:'vp',label:'24h VAH'},{p:v24.VAL,kind:'vp',label:'24h VAL'});
  v24.HVN.forEach(p=>out.push({p,kind:'vp',label:'24h HVN'}));v24.LVN.forEach(p=>out.push({p,kind:'vp',label:'24h LVN (fast zone)'}))}
 if(v4){out.push({p:v4.POC,kind:'vp',label:'4-day POC'},{p:v4.VAH,kind:'vp',label:'4-day VAH'},{p:v4.VAL,kind:'vp',label:'4-day VAL'})}
 const seen=[];const pl=[...lpools(m15,tol),...lpools(h1.slice(-96),tol)].filter(x=>near(x.p)).sort((x,y)=>Math.abs(x.p-last)-Math.abs(y.p-last));
 let up=0,dn=0;
 for(const x of pl){if(seen.some(q=>Math.abs(q-x.p)<=tol))continue;if(x.side==='high'?up>=3:dn>=3)continue;seen.push(x.p);x.side==='high'?up++:dn++;
  out.push({p:x.p,kind:'liq',label:(x.eq?'Equal ':'Swing ')+(x.side==='high'?'highs · buy stops above':'lows · sell stops below')})}
 autoSc[sym]={levels:out.filter(l=>near(l.p)),asof:Date.now()};
}
async function pullAuto(force){
 if(liveOK===false||(!force&&Date.now()-autoT<5*60e3))return;autoT=Date.now();const sym=st.sym;
 try{
  const get=(tf,n)=>getRows(sym,tf,n);
  const [h1,m15]=await Promise.all([get('1H',100),get('15m',100)]);if(h1.length<20||m15.length<20)return;
  buildAuto(sym,h1,m15);if(sym===st.sym){renderText();if(SCTF())render(false)}
 }catch(e){}
}
// The scalp layer to show: written levels while fresh, live levels once they are over 90 minutes old.
function scalpOf(a,sym){
 const sc=a.scalp,au=autoSc[sym];
 const fresh=!/autoscalp/.test(location.search)&&sc&&sc.asof&&Date.now()-new Date(sc.asof).getTime()<90*60e3;
 if(au&&!fresh)return{levels:au.levels,zones:sc?sc.zones:[],plan:sc?sc.plan:[],asof:sc&&sc.asof,live:au.asof};
 return sc?{...sc,live:0}:null;
}
// Boxes of finished waves (labels that say held/done) stay off the chart.
const liveZones=a=>(a.proj_zones||[]).filter(z=>!/\bheld\b|\bdone\b|\bfinished\b/i.test(z.label||''));
const pathsOn=a=>st.layers.waves?(a.paths||[]).filter(p=>(p.tfs||['1W','1D','4H']).includes(st.tf)):[];
function activeLines(a){
 const ln=[];
 // invalidation lines belong to the wave count; S/R to the S/R layer
 mainLevels(a).forEach(l=>{if(l.tfs&&!l.tfs.includes(st.tf))return;if(['inv','fib','tp','stop','entry'].includes(l.kind)&&!degOn(l.deg))return;if((l.kind==='fib'&&st.layers.fib)||(l.kind==='inv'&&st.layers.waves&&st.layers.inv!==false)||(l.kind!=='fib'&&l.kind!=='inv'&&st.layers.levels))ln.push(l)});
 if(st.layers.plan)(a.plan_lines||[]).forEach(l=>ln.push(l));
 const sc=scalpOf(a,st.sym);if(st.layers.scalp&&SCTF()&&sc)(sc.levels||[]).forEach(l=>ln.push({...l,deg:l.deg||'small'}));
 if(st.layers.scalp&&LTF())(a.scalp_lines||[]).filter(l=>!l.tfs||l.tfs.includes(st.tf)).forEach(l=>ln.push({...l,deg:l.deg||'small'}));
 return ln;
}
function makeChart(){
 const box=$('lw');
 chart=LW.createChart(box,{autoSize:true,
  layout:{background:{type:'solid',color:col.bg},textColor:col.mute,fontFamily:'Inter,system-ui,sans-serif',fontSize:12},
  grid:{vertLines:{color:rgba(col.line,.6)},horzLines:{color:rgba(col.line,.6)}},
  rightPriceScale:{borderColor:col.line,scaleMargins:{top:.13,bottom:.06},minimumWidth:72},
  timeScale:{borderColor:col.line,rightOffset:6,barSpacing:7,minBarSpacing:.5,
   tickMarkFormatter:(t,type)=>{const d=new Date(t*1000);
    if(type<=1)return d.toLocaleDateString([], {month:'short',year:type===0?'numeric':undefined});
    if(type===2)return d.toLocaleDateString([], {month:'short',day:'numeric'});
    return d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}},
  localization:{timeFormatter:t=>when(t*1000),priceFormatter:p=>fmt(p,A?A.assets[st.sym].dp:2)},
  crosshair:{mode:LW.CrosshairMode.Normal,vertLine:{color:col.mute,labelBackgroundColor:col.panel},horzLine:{color:col.mute,labelBackgroundColor:col.panel}},
  handleScroll:{mouseWheel:true,pressedMouseMove:true,horzTouchDrag:true,vertTouchDrag:true},
  handleScale:{axisPressedMouseMove:{time:true,price:true},axisDoubleClickReset:{time:true,price:true},mouseWheel:true,pinch:true}});
 cs=chart.addCandlestickSeries({upColor:col.up,downColor:col.dn,wickUpColor:col.up,wickDownColor:col.dn,borderVisible:false,
  priceLineColor:col.mute,
  autoscaleInfoProvider:orig=>{const r=orig();if(!r||!r.priceRange)return r;const k=keyPrices();
   for(const p of k){if(p<r.priceRange.minValue)r.priceRange.minValue=p;if(p>r.priceRange.maxValue)r.priceRange.maxValue=p}return r}});
 ov=$('ov');octx=ov.getContext('2d');
 chart.timeScale().subscribeVisibleLogicalRangeChange(()=>{dirty=true});
 chart.subscribeCrosshairMove(p=>{const d=p&&p.seriesData&&p.seriesData.get(cs);showOHLC(d&&d.open!==undefined?d:null)});
 const loop=()=>{tick();requestAnimationFrame(loop)};requestAnimationFrame(loop);
}
// Prices the default view must show: (4)/(5) targets and zones, plus key levels near price.
function keyPrices(){
 if(!A)return[];const a=asset(),b=bars(st.sym,st.tf);if(!b.length)return[];
 const last=b[b.length-1].c,band={'1m':0.012,'5m':0.02,'15m':0.03,'1H':0.06}[st.tf]||0.15,out=[];
 const near=SCTF();
 if(st.layers.waves){(near?(a.projection||[]).slice(0,2):(a.projection||[])).forEach(q=>out.push(q.p));(near?liveZones(a).slice(0,2):liveZones(a)).forEach(z=>{out.push(z.from,z.to)})}
 if(SCTF()){const k=out.filter(p=>Math.abs(p/last-1)<=band);out.length=0;out.push(...k)}
 activeLines(a).forEach(l=>{if(Math.abs(l.p/last-1)<=band)out.push(l.p)});
 if(!near)pathsOn(a).forEach(p=>p.pts.forEach(q=>out.push(q.p)));
 if(st.layers.levels&&(hiTF()||st.tf==='4H'))(a.big_zones||[]).forEach(z=>out.push(z.from,z.to));
 return out;
}
function showOHLC(k){
 const b=bars(st.sym,st.tf);if(!A||!b.length)return;const dp=A.assets[st.sym].dp;
 if(!k){const x=b[b.length-1];k={time:sec(x.t),open:x.o,high:x.h,low:x.l,close:x.c}}
 const up=k.close>=k.open;
 $('ohlc').innerHTML=`${esc(when(k.time*1000))} <span>O</span> ${fmt(k.open,dp)} <span>H</span> ${fmt(k.high,dp)} <span>L</span> ${fmt(k.low,dp)} <span>C</span> <b class="${up?'u':'d'}">${fmt(k.close,dp)}</b>`;
}
function render(resetView){
 if(!A||!C||!chart)return;
 const a=asset(),b=bars(st.sym,st.tf),dp=a.dp;
 let oldRange=null;const lt=x=>{const f=Math.floor(x);return tAt(f)+(x-f)*grid.step};
 if(!resetView){try{const r=chart.timeScale().getVisibleLogicalRange();if(r&&grid.b.length)oldRange={from:lt(r.from),to:lt(r.to)}}catch(e){}}
 extra.forEach(s=>{try{chart.removeSeries(s)}catch(e){}});extra=[];
 plines.forEach(o=>{try{cs.removePriceLine(o.pl)}catch(e){}});plines=[];
 if(!b.length){cs.setData([]);return}
 grid={t0:b[0].t,step:STEP[st.tf]||(b.length>1?b[1].t-b[0].t:9e5),n:b.length,b};
chart.applyOptions({timeScale:{timeVisible:!hiTF(),secondsVisible:false}});
 cs.applyOptions({priceFormat:{type:'price',precision:dp,minMove:1/10**dp}});
 cs.setData(b.map(k=>({time:sec(k.t),open:k.o,high:k.h,low:k.l,close:k.c})));
 const lastT=b[b.length-1].t;
 // future whitespace so projections and drawings have room to the right
 let endT=lastT+12*grid.step;
 if(st.layers.waves)(a.projection||[]).forEach(q=>{endT=Math.max(endT,snap(q.t)+10*grid.step)});
 liveZones(a).forEach(z=>{endT=Math.max(endT,snap(z.t2)+4*grid.step)});
 for(const p of pathsOn(a))for(const q of p.pts)endT=Math.max(endT,snap(q.t)+6*grid.step);
 endT=Math.min(endT,lastT+Math.max(60,Math.min(b.length,400))*grid.step);
 const ws=[];for(let t=lastT+grid.step;t<=endT;t+=grid.step)ws.push({time:sec(t)});
 const base={lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false};
 const pad=chart.addLineSeries({...base,color:'rgba(0,0,0,0)',autoscaleInfoProvider:()=>null});pad.setData(ws);extra.push(pad);
 // wave zigzag: every wave (thin dashed) plus the larger degree on its own (solid)
 wavePos=[];pathPos=[];
 if(st.layers.waves){
  // On 1W/1D small-degree waves are left out; two waves in one candle keep only the larger degree,
  // so labels never pile up or get pushed into later candles while history loads.
  const RK={big:3,mid:2,small:1},b0=b.length?b[0].t:grid.t0;
  const pts=[];for(const w of a.waves){if(w.t<b0||w.t>lastT+grid.step)continue;if(!degOn(w.deg))continue;if(w.tfs&&!w.tfs.includes(st.tf))continue;let t=floorT(w.t);
   const pv=pts[pts.length-1];if(pv&&t<=pv.t){const r1=RK[w.deg]||2,r0=RK[pv.w.deg]||2;
    // two waves of the same degree in one candle (e.g. (1) top and (2) low on 1D): keep both, joined by a vertical stroke
    if(r1===r0&&!pv.dup){pts.push({t:pv.t,p:w.p,w,dup:true});continue}
    if(r1>r0)pts[pts.length-1]={t:pv.t,p:w.p,w};continue}
   pts.push({t,p:w.p,w})}
  // MCO style: wave labels as text at each pivot, no lines joining the waves
  wavePos=pts;vStrokes=[];
  const pr=a.projection||[];
  if(pr.length&&pts.length){const q=[pts[pts.length-1]];
   for(const o of pr){let t=snap(o.t);if(t<=q[q.length-1].t)t=q[q.length-1].t+grid.step;q.push({t,p:o.p,color:DC(PD(o))})}
  }
  // larger-degree C paths (1D/4H): primary solid, alternate dashed
  for(const p of pathsOn(a)){if(!pts.length)break;const q=[{t:pts[pts.length-1].t,p:pts[pts.length-1].p}];
   for(const o of p.pts){let t=snap(o.t);if(t<=q[q.length-1].t)t=q[q.length-1].t+grid.step;q.push({t,p:o.p,o})}
   const al=ALT(p),c=al?col.dn:col.wmid;
   pathPos.push({p,q,c})}
 }
 // levels as price lines (labels on the right axis, like TradingView)
 const rc=refClose();srRef=rc;
 const lpx=b[b.length-1].c;const invs=activeLines(a).filter(l=>l.kind==='inv'&&!/\balt|red\)/i.test(l.label||''));const inv1=invs.length?invs.reduce((m,l)=>Math.abs(l.p-lpx)<Math.abs(m.p-lpx)?l:m):null;
 for(const l0 of activeLines(a)){if(l0.kind==='inv'&&l0!==inv1)continue;if(l0.kind==='inv'){const pl=cs.createPriceLine({price:l0.p,color:col.dn,lineWidth:1,lineStyle:0,axisLabelVisible:true,title:'Invalidation · '+String(l0.label).split(/: |; /)[0],axisLabelColor:col.dn,axisLabelTextColor:'#fff'});plines.push({pl,l:{...l0,label:'Invalidation · '+String(l0.label).split(/: |; /)[0]},shown:true,sk:'inv',dc:true});continue}if(LTF()&&l0.kind!=='inv'&&Math.abs(l0.p/lpx-1)>0.02)continue;const d=l0.deg||'mid',l1=isSR(l0.kind)?{...l0,label:srLabel(l0.label)}:l0,l={...l1,label:TG[d]+' · '+(SCTF()?String(l1.label).split(/: |; /)[0]:l1.label)};const k=srKind(l,rc),dc=['inv','fib','stop','tp','entry'].includes(l.kind),c=dc?DC(d):(col[k]||col.mute);
  const pl=cs.createPriceLine({price:l.p,color:c,lineWidth:(l.kind==='inv'||l.kind==='stop')?2:1,lineStyle:lineStyle(l.kind),axisLabelVisible:true,title:l.label,axisLabelColor:c,axisLabelTextColor:'#fff'});
  plines.push({pl,l,shown:true,sk:k,dc})}
 if(resetView)fit();
 else if(oldRange){chart.timeScale().setVisibleLogicalRange({from:idx(oldRange.from),to:idx(oldRange.to)})}
 $('px').textContent=fmt(b[b.length-1].c,dp);showOHLC(null);dirty=true;
}
function fit(){
 const a=asset(),n=grid.n;let e=n+8;
 if(st.layers.waves)(a.projection||[]).forEach(q=>{e=Math.max(e,Math.min(idx(snap(q.t))+5,n+Math.max(60,n*0.25)))});
 if(hiTF())pathsOn(a).forEach(p=>p.pts.forEach(q=>{e=Math.max(e,idx(snap(q.t))+8)}));
 const cap={'1m':180,'5m':144,'15m':100,'1H':240,'4H':400,'1D':520,'1W':400}[st.tf]||400;
 const i5=hiTF()?-1:(a.fit_from||'5')==='all'?-1:a.waves.map(x=>x.label).lastIndexOf(a.fit_from||'5');
 const w=a.waves.filter((x,i)=>x.t>=grid.t0&&i>=i5).map(x=>idx(x.t));const first=w.length?Math.min(...w)-10:n-cap;
 // scalp views open on the recent bars, but always far enough back to show the last swing-degree pivot (e.g. the (4) low of the running five)
 let from=Math.max(-1,SCTF()?n-cap:Math.max(n-cap,first));
 if(SCTF()&&(st.tf==='15m'||st.tf==='1H')){const wv=[...a.waves].filter(x=>(x.deg==='mid'||x.deg==='big')&&!x.hide&&x.t>=grid.t0&&(!x.tfs||x.tfs.includes(st.tf))),w4=wv.filter(x=>/(^|\()4(\)|\b)/.test(String(x.label))),lm=(w4.length?w4:wv).map(x=>idx(x.t)).filter(v=>v>=0&&v<n);if(lm.length){const li=Math.max(...lm);from=Math.max(Math.min(from,li-12),n-420,-1)}}
 e=Math.min(e,n+Math.max(10,Math.round((n-from)*(HTF()?0.45:0.32))));
 chart.priceScale('right').applyOptions({autoScale:true});
 chart.timeScale().setVisibleLogicalRange({from,to:e});dirty=true;
}
// Hide labels that would sit on top of each other; the most important level wins.
function declutter(){
 // axis tags must not cover the live price tag; titles sit inside the chart, so only titles collide with titles
 const ax=[],ti=[];const b=bars(st.sym,st.tf);if(b.length){const y=cs.priceToCoordinate(b[b.length-1].c);if(y!==null)ax.push(y)}
 const order=[...plines].sort((x,y)=>prio(x.l.kind)-prio(y.l.kind));
 for(const o of order){const y=cs.priceToCoordinate(o.l.p),ok=y!==null;
  const showT=ok&&!ti.some(t=>Math.abs(t-y)<15),showA=ok&&!ax.some(t=>Math.abs(t-y)<15);
  if(showT)ti.push(y);if(showA)ax.push(y);
  const k=showA+'|'+showT;if(k!==o.k){o.k=k;o.pl.applyOptions({axisLabelVisible:showA,title:showT?o.l.label:''})}}
}
let srRef=null;
// Recolour support/resistance when a candle closes through a level (not on a live wick).
function srRecolour(){const rc=refClose();if(rc===srRef)return;srRef=rc;let ch=false;
 for(const o of plines){if(!isSR(o.l.kind)||o.dc)continue;const k=srKind(o.l,rc);if(k!==o.sk){o.sk=k;ch=true;const c=col[k]||col.mute;o.pl.applyOptions({color:c,axisLabelColor:c})}}
 if(ch)renderLevels()}
function tick(){
 if(!chart||!A)return;srRecolour();const box=$('chart'),W=box.clientWidth,H=box.clientHeight;
 const r=chart.timeScale().getVisibleLogicalRange();
 const key=[W,H,r&&r.from.toFixed(2),r&&r.to.toFixed(2),cs.priceToCoordinate(1000),cs.priceToCoordinate(2000),st.sym,st.tf].join('|');
 if(!dirty&&key===lastKey)return;dirty=false;lastKey=key;declutter();drawOverlay(W,H);
}
function drawOverlay(W,H){
 const dpr=window.devicePixelRatio||1;if(ov.width!==Math.round(W*dpr)||ov.height!==Math.round(H*dpr)){ov.width=Math.round(W*dpr);ov.height=Math.round(H*dpr)}
 const c=octx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 const a=asset(),dp=a.dp,b=bars(st.sym,st.tf);if(!b.length)return;
 const pw=W-chart.priceScale('right').width(),ph=H-chart.timeScale().height();
 const X=ms=>chart.timeScale().logicalToCoordinate(idx(ms)),Y=p=>cs.priceToCoordinate(p);
 c.save();c.beginPath();c.rect(0,0,pw,ph);c.clip();c.textBaseline='middle';
 // scalp zones (1H/15m)
 const szl=[];const scz=scalpOf(a,st.sym);if(st.layers.scalp&&SCTF()&&scz){
  // finished setups (stopped, cancelled, never triggered...) are history: keep them off the chart
  for(const z of (scz.zones||[]).filter(z=>!/cancel|never trigger|stopped|replaced|failed|closed|TPs? hit|TP1 hit|took TP|void/i.test(z.label||''))){const y1=Y(Math.max(z.from,z.to)),y2=Y(Math.min(z.from,z.to));if(y1===null||y2===null)continue;
   const cz=z.side==='short'?col.dn:col.up;c.fillStyle=rgba(cz,.14);c.fillRect(0,y1,pw,Math.max(2,y2-y1));
   if((y1+y2)/2>8&&(y1+y2)/2<ph-8)szl.push({t:String(z.label||'').split(':')[0].trim(),y:(y1+y2)/2,cz})}}
 if(st.layers.levels)for(const z of a.big_zones||[]){const y1=Y(Math.max(z.from,z.to)),y2=Y(Math.min(z.from,z.to));if(y1===null||y2===null)continue;
  c.fillStyle=rgba(col.dn,.10);c.fillRect(0,y1,pw,Math.max(2,y2-y1));c.strokeStyle=rgba(col.dn,.5);c.setLineDash([4,4]);c.strokeRect(-1,y1,pw+2,Math.max(2,y2-y1));c.setLineDash([]);
  c.font='600 11px Inter,sans-serif';c.textAlign='left';const tw=c.measureText(z.label).width;c.fillStyle=rgba(col.bg,.8);c.fillRect(4,(y1+y2)/2-7,tw+8,14);c.fillStyle=col.dn;c.fillText(z.label,8,(y1+y2)/2)}
 const boxes=[],hit=r=>boxes.some(o=>o.x1<r.x2&&r.x1<o.x2&&o.y1<r.y2&&r.y1<o.y2),claim=r=>{if(hit(r))return false;boxes.push(r);return true};
 if(st.layers.waves){
  // Every label on the chart claims a box; a label that would overlap one already drawn is skipped.
  const tag=(txt,x,y,colr,font,align)=>{c.font=font;const tw=c.measureText(txt).width+8,x1=align==='left'?x-4:x-tw/2,r={x1,x2:x1+tw,y1:y-8,y2:y+8};
   if(!claim(r))return false;c.fillStyle=rgba(col.bg,.88);c.fillRect(r.x1,r.y1,tw,16);c.fillStyle=colr;c.textAlign=align||'center';c.fillText(txt,align==='left'?x:x,y);c.textAlign='center';return true};
  // projected zones: boxes now, labels later
  const zl=[];
  for(const z of liveZones(a)){const x1=X(floorT(z.t1)),x2=X(snap(z.t2)),y1=Y(Math.max(z.from,z.to)),y2=Y(Math.min(z.from,z.to));
   if([x1,x2,y1,y2].some(v=>v===null))continue;const zc=z.alt?col.dn:DC(PD(z));c.fillStyle=rgba(zc,.12);c.fillRect(x1,y1,Math.max(2,x2-x1),Math.max(2,y2-y1));
   c.strokeStyle=rgba(zc,.6);c.lineWidth=1;c.strokeRect(x1,y1,Math.max(2,x2-x1),Math.max(2,y2-y1));zl.push({z,x1,y1,zc})}
  // MCO style: main trend line and the pullback Fibs of the running swing, drawn under the labels
  {const pv=[...wavePos].filter(x=>!x.w.hide&&!x.dup).sort((p,q)=>p.t-q.t),lpx=b[b.length-1].c,LT=floorT(b[b.length-1].t),YEL='rgb(227,179,65)',ORG='rgb(240,136,62)';
   if(pv.length>1){
    // trend line: from the structure's extreme pivot, through the later swing pivot that keeps every later swing on one side
    let hi=pv[0],lo=pv[0];for(const x of pv){if(x.p>hi.p)hi=x;if(x.p<lo.p)lo=x}
    const up=lo.t>=hi.t,A0=up?lo:hi,ia=pv.indexOf(A0);
    const sw=pv.filter((x,i)=>i>ia&&(up?(x.p<(pv[i-1]?.p??Infinity)&&x.p<(pv[i+1]?.p??Infinity)):(x.p>(pv[i-1]?.p??-Infinity)&&x.p>(pv[i+1]?.p??-Infinity))));
    let best=null,bs=0;for(const x of sw){const sl=(x.p-A0.p)/(x.t-A0.t);if(best===null||(up?sl<bs:sl>bs)){best=x;bs=sl}}
    if(best&&(up?bs>0:bs<0)){const tEnd=LT+80*grid.step,x1=X(A0.t),y1=Y(A0.p),x2=X(tEnd),y2=Y(A0.p+bs*(tEnd-A0.t)),yNow=A0.p+bs*(LT-A0.t);
     if(x1!==null&&y1!==null&&x2!==null&&y2!==null){c.save();c.strokeStyle=YEL;c.lineWidth=1.6;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.restore();
      const xn=X(LT),yn=Y(yNow);if(xn!==null&&yn!==null&&yn>10&&yn<ph-10)tag('Trend line '+fmt(yNow,dp),Math.min(pw-70,xn+60),yn+(up?14:-14),YEL,'11px Inter,sans-serif')}}
    // MCO-style Fib boxes from the pivots of this timeframe's degree:
    //  - last pivot ends an impulse leg (1,3,5,i,iii,v,a,c,A,C) and price is retracing -> correction box 23.6/38.2/50% (50% = usual max) of that leg,
    //    plus the next leg's targets (61.8-161.8% of that leg) from the correction's extreme so far
    //  - last pivot ends a correction (2,4,ii,iv,b,B,X) -> pullback box of the running leg, plus its targets (100-161.8% of the previous impulse leg)
    const TD={'1W':'big','1D':'big','4H':'mid','1H':'mid','15m':'small','5m':'small','1m':'small'},ord=['small','mid','big'];let P=[];
    const aw=(a.waves||[]).filter(w=>!w.hide&&degOn(w.deg)&&(!w.tfs||w.tfs.includes(st.tf))).map(w=>({t:floorT(w.t),p:w.p,w})).sort((p,q)=>p.t-q.t);const fd=g=>aw.filter(x=>x.w.deg===g&&!x.w.sub);const d0=ord.indexOf(TD[st.tf]||'mid');
    for(let i=d0;i<3&&P.length<2;i++)P=fd(ord[i]);
    for(let j=d0-1;j>=0;j--){const Q=fd(ord[j]);if(Q.length>=3&&(!P.length||Q[Q.length-1].t>P[P.length-1].t)){P=Q;break}}
    const core=x=>{const m=String(x.w.label).match(/^\(?([ivx]+|\d+|[a-eA-EWXYZ])\)?(?=[\s=?]|$)/);return m?m[1]:''};
    const isImp=k=>/^(i|iii|v|1|3|5|a|c|A|C|W|Y)$/.test(k),isCor=k=>/^(ii|iv|2|4|b|B|X|d|e)$/.test(k);
    const NX={'1':'2','2':'3','3':'4','4':'5','i':'ii','ii':'iii','iii':'iv','iv':'v','a':'b','b':'c','A':'B','B':'C','W':'X','X':'Y'};
    const wn=(x,step)=>{const k=core(x);let n=k;for(let q=0;q<step;q++)n=NX[n]||'';if(!n)return '';const par=/^\(/.test(String(x.w.label));return (par?'('+n+')':n)+' '};
    const PU=ORG,TGT='rgb(110,150,255)',mxl=(a.fibs&&a.fibs.levels||[]).filter(f=>/max/i.test(f.r));
    const box=(lv,colr,xa,boldIdx)=>{const ys=lv.map(l=>{const v=Y(l.p);return v===null?(l.p>lpx?-99:ph+99):v});if(xa===null)return;xa=Math.max(xa,0);const t=Math.max(0,Math.min(...ys)),bt=Math.min(ph,Math.max(...ys));
     c.save();c.fillStyle=rgba(colr,.10);c.fillRect(xa,t,pw-xa,Math.max(2,bt-t));
     const RA=colr!==PU,off=lv.filter((l,i)=>ys[i]<14||ys[i]>ph-4);if(off.length){c.font='600 11px Inter,sans-serif';c.textAlign='left';const up=ys[lv.indexOf(off[0])]<14;
      const t0=(up?'↑ ':'↓ ')+off.map(l=>`${l.n} ${fmt(l.p,dp)}`).join(' · '),tw=c.measureText(t0).width+8,lx=RA?Math.min(pw-tw-4,xa+Math.max(6,(pw-xa)*0.3)):Math.min(pw-tw-4,xa+6),yy=up?16:ph-8;
      c.fillStyle=rgba(col.bg,.92);c.fillRect(lx-4,yy-11,tw,14);c.fillStyle=colr;c.fillText(t0,lx,yy);boxes.push({x1:lx-4,x2:lx-4+tw,y1:yy-11,y2:yy+3})}
     lv.forEach((l,i)=>{const y=ys[i];if(y<14||y>ph-4)return;c.strokeStyle=colr;c.lineWidth=i===boldIdx?1.6:1;c.beginPath();c.moveTo(xa,y);c.lineTo(pw,y);c.stroke();
      const t0=`${l.n} (${fmt(l.p,dp)})`;c.font=(i===boldIdx||RA?'600 ':'')+'11px Inter,sans-serif';const tw=c.measureText(t0).width+8,lx=RA?Math.min(pw-tw-4,xa+Math.max(6,(pw-xa)*0.3)):Math.min(pw-tw-4,xa+6);
      c.fillStyle=rgba(col.bg,.9);c.fillRect(lx-4,y-15,tw,14);c.fillStyle=colr;c.textAlign='left';c.fillText(t0,lx,y-8);boxes.push({x1:lx-4,x2:lx-4+tw,y1:y-15,y2:y-1})});c.restore()};
    if(P.length>=2&&st.layers.fib!==false){const S1=P[P.length-1],S0=P[P.length-2],Sm=P.length>=3?P[P.length-3]:null,k1=core(S1),upLeg=S1.p>S0.p;
     const after=b.filter(k=>k.t>S1.t),xa0=X(floorT(S1.t));
     const corr=isImp(k1)||(!isCor(k1)&&(upLeg?lpx<S1.p:lpx>S1.p));
     const capT=(l,dir)=>{const m=mxl.find(f=>dir?f.p>lpx:f.p<lpx);return !m||(dir?l.p<=m.p+1e-9:l.p>=m.p-1e-9)};
     if(corr){const L=S1.p-S0.p;let E=null;for(const k of after){const v=upLeg?k.l:k.h;if(E===null||(upLeg?v<E:v>E))E=v}
      const w1=wn(S1,1),w2=wn(S1,2);box([[0.236,'23.6%'],[0.382,'38.2%'],[0.5,'50.0% max']].map(([r,n])=>({p:S1.p-L*r,n:w1+n})),PU,xa0,2);
      if(E!==null){const dir=upLeg,w3=/^(3|iii)$/.test(k1)&&P.length>=4,L1=w3?(P[P.length-3].p-P[P.length-4].p):L,tg=(w3?[[0.618,'61.8%'],[1,'100%'],[1.236,'123.6%'],[1.618,'161.8%']]:[[0.618,'61.8%'],[1,'100%'],[1.236,'123.6%'],[1.382,'138.2%'],[1.618,'161.8%']]).map(([r,n])=>({p:E+L1*r,n:(w2||'next leg ')+n+(w3?' of 1':'')}));
       if(tg.length)box(tg,TGT,X(LT),-1)}}
     else{
      const u=lpx>=S1.p;let Ex=null;for(const k of after){const v=u?k.h:k.l;if(Ex===null||(u?v>Ex:v<Ex))Ex=v}
      const w1=wn(S1,1);if(Ex!==null&&Math.abs(Ex-S1.p)>0)box([[0.236,'23.6%'],[0.382,'38.2%'],[0.5,'50.0% max']].map(([r,n])=>({p:Ex-(Ex-S1.p)*r,n:'pullback '+n})),PU,X(LT),2);
      if(Sm){const L=S0.p-Sm.p,tg=[[1,'100%'],[1.236,'123.6%'],[1.382,'138.2%'],[1.618,'161.8%']].map(([r,n])=>({p:S1.p+L*r,n:w1+n}));
       if(tg.length)box(tg,TGT,X(LT),-1)}}}
   }}
  // MCO style: yellow max zone of the running wave, from its last target level to the farthest it can go
  {const fb=a.fibs,lpx=b[b.length-1].c,LT=floorT(b[b.length-1].t),YZ='rgb(227,179,65)';
   if(fb&&fb.levels&&fb.levels.length&&st.layers.fib!==false){
    const EX=/wrong|dies|close (above|under|below)|so far|support|invalid|stop/i,mx=fb.levels.filter(f=>/max/i.test(f.r)),cand=fb.levels.filter(f=>!/max/i.test(f.r)&&!EX.test(f.r));
    const upN=cand.filter(f=>f.p>lpx).length,dnN=cand.filter(f=>f.p<lpx).length,up=upN>=dnN&&upN>0||(!cand.length&&mx.length&&mx[0].p>lpx);
    const side=cand.filter(f=>up?f.p>lpx:f.p<lpx),mxs=mx.filter(f=>up?f.p>lpx:f.p<lpx);
    const M=mxs.length?mxs.reduce((m,f)=>up?(f.p>m.p?f:m):(f.p<m.p?f:m)):(side.length?side.reduce((m,f)=>up?(f.p>m.p?f:m):(f.p<m.p?f:m)):null);
    const inner=side.filter(f=>f!==M&&(up?f.p<M?.p:f.p>M?.p));const lo=inner.length?inner.reduce((m,f)=>up?(f.p>m.p?f:m):(f.p<m.p?f:m)):null;
    if(M&&lo){const x0=Math.max(0,X(LT)??0),y1=Y(M.p),y2=Y(lo.p);if(y1!==null&&y2!==null){const t=Math.min(y1,y2),h=Math.max(2,Math.abs(y2-y1));
     c.save();c.fillStyle=rgba(YZ,.18);c.fillRect(x0,t,pw-x0,h);c.strokeStyle=rgba(YZ,.8);c.lineWidth=1;c.strokeRect(x0,t,pw-x0,h);c.restore();
     const txt=`Max zone ${fb.wave&&fb.wave.length<24?fb.wave+' ':''}${fmt(lo.p,dp)}–${fmt(M.p,dp)}`;c.font='600 11px Inter,sans-serif';const tw=c.measureText(txt).width+8,lx=Math.max(4,Math.min(pw-tw-4,x0+6)),ly=up?t+9:t+h-9;
     if(ly>8&&ly<ph-8){c.fillStyle=rgba(col.bg,.85);c.fillRect(lx-4,ly-7,tw,14);c.fillStyle=YZ;c.textAlign='left';c.fillText(txt,lx,ly);boxes.push({x1:lx-4,x2:lx-4+tw,y1:ly-7,y2:ly+7})}}}}}
  // wave labels, placed on the same candles as the zigzag (bigger degree wins a clash)
  c.textAlign='center';const rk={big:0,mid:1,small:2};
  const lab=[...wavePos].sort((p,q)=>(rk[p.w.deg]??1)-(rk[q.w.deg]??1));
  for(const {t,w} of lab){if(w.hide)continue;const x=X(t),y=Y(w.p);if(x===null||y===null||x<-30||x>pw+30)continue;
   const up=w.pos==='above',big=w.deg==='big';
   c.font=(big?'700 16px':w.deg==='mid'?'600 13px':'12px')+' "Space Grotesk",Inter,sans-serif';const lw=Math.max(36,c.measureText(w.label).width+10);
   // never drop a wave label: try its side, the other side, then stacked further out, then draw it anyway
   const H=big?38:32,mk=(u,o)=>({x1:x-lw/2,x2:x+lw/2,y1:u?y-H-o:y+2+o,y2:u?y-2-o:y+H+o,u,o});
   const cands=[mk(up,0),mk(!up,0),mk(up,H),mk(!up,H),mk(up,2*H)];let bx=cands.find(r=>!hit(r))||cands[0];boxes.push(bx);
   const off=bx.o,upx=bx.u;
   c.fillStyle=DC(w.deg);
   const ty=upx?y-12-off:y+12+off;
   if(big){const tw=c.measureText(w.label).width+10;c.strokeStyle=col.wbig;c.lineWidth=1.4;c.beginPath();c.arc(x,ty,Math.max(9,tw/2),0,7);c.stroke()}
   const lw2=c.measureText(w.label).width+8,py=upx?ty-(big?19:14):ty+(big?19:14);
   if(!big){const sty=c.fillStyle;c.fillStyle=rgba(col.bg,.95);c.fillRect(x-lw2/2,ty-9,lw2,18);c.fillStyle=sty}
   c.fillText(w.label,x,ty);c.font='11px Inter,sans-serif';const pw2=c.measureText(fmt(w.p,dp)).width+6;
   c.fillStyle=rgba(col.bg,.95);c.fillRect(x-pw2/2,py-7,pw2,14);c.fillStyle=col.mute;c.fillText(fmt(w.p,dp),x,py)}
  // projection points: label and price
  const edge=(x,y,colr,txt)=>{const top=y<0,yy=top?8:ph-8;c.fillStyle=colr;c.beginPath();if(top){c.moveTo(x,yy-6);c.lineTo(x-6,yy+4);c.lineTo(x+6,yy+4)}else{c.moveTo(x,yy+6);c.lineTo(x-6,yy-4);c.lineTo(x+6,yy-4)}c.fill();
   tag(txt,Math.max(40,Math.min(pw-40,x)),top?yy+16:yy-16,colr,'600 12px "Space Grotesk",Inter,sans-serif')};
  for(const q of a.projection||[]){const x=X(snap(q.t)),y=Y(q.p);if(x===null||y===null)continue;const up=q.pos!=='below',t2=q.text||fmt(q.p,dp);
   const qc=DC(PD(q));if(y<0||y>ph){edge(Math.min(x,pw-10),y,qc,q.label+' '+fmt(q.p,dp));continue}
   c.font='600 13px "Space Grotesk",Inter,sans-serif';const xl=Math.max(40,Math.min(pw-c.measureText(q.label).width/2-6,x)),lw3=c.measureText(q.label).width+8;
   // never drop a projection label: label + price as one block, tried on its side, the other side, then further out, else drawn anyway
   const blk=(u,o)=>u?{x1:xl-lw3/2,x2:xl+lw3/2,y1:y-12-o-24,y2:y-4-o,u,o}:{x1:xl-lw3/2,x2:xl+lw3/2,y1:y+4+o,y2:y+12+o+24,u,o};
   const pc2=[blk(up,0),blk(!up,0),blk(up,30),blk(!up,30),blk(up,60)];const bq=pc2.find(r=>!hit(r))||pc2[0];
   const ty=bq.u?y-12-bq.o:y+12+bq.o;const draw=(txt,yy,f)=>{c.font=f;const tw=c.measureText(txt).width+8;c.fillStyle=rgba(col.bg,.88);c.fillRect(xl-tw/2,yy-8,tw,16);c.fillStyle=qc;c.textAlign='center';c.fillText(txt,xl,yy)};
   draw(q.label,ty,'600 13px "Space Grotesk",Inter,sans-serif');boxes.push(bq)}
  // running wave: Fib levels where price can turn, coloured by degree
  const fb=a.fibs,fbb=bars(st.sym,st.tf),fLT=fbb.length?floorT(fbb[fbb.length-1].t):null;if(fb&&st.layers.waves&&st.layers.fib!==false&&fLT){const x0=Math.max(0,X(fLT)??0),fc=DC(fb.deg||'mid');
   c.save();c.lineWidth=1;c.strokeStyle=rgba(fc,.75);
   for(const f of fb.levels){const y=Y(f.p);if(y===null||y<0||y>ph)continue;c.beginPath();c.moveTo(x0,y);c.lineTo(pw,y);c.stroke();
    tag(`${String(f.r).split(/: |; /)[0]} (${fmt(f.p,dp)})`,x0+6,y-8,fc,'11px Inter,sans-serif','left')}
   c.restore()}
  // zone labels
  for(const {z,x1,y1,zc} of zl)tag(z.label,Math.max(6,x1+4),y1-10,zc,'11px Inter,sans-serif','left');
  // alternate counts: red text only (no path lines)
  for(const {p,q,c:pc} of pathPos){
   q.forEach((o,i)=>{if(!i||!o.o)return;const x=X(o.t),y=Y(o.p);if(x===null||y===null)return;const up=o.o.pos!=='below';
    const ty=up?y-12:y+12;
    if(o.o.label)tag(o.o.label,x,ty,pc,'600 12px "Space Grotesk",Inter,sans-serif');if(o.o.text)tag(o.o.text,x,up?ty-16:ty+16,pc,'11px Inter,sans-serif')});
   const e=q[q.length-1],x=X(e.t),y=Y(e.p);if(x!==null&&y!==null&&p.name&&(y<0||y>ph)){edge(Math.min(x,pw-10),y,pc,p.name+' '+fmt(e.p,dp))}
   else if(x!==null&&y!==null&&p.name){c.font='600 11px Inter,sans-serif';const tw=c.measureText(p.name).width+8,cx=Math.max(tw/2,Math.min(pw-tw/2,x));
    tag(p.name,cx,y+(e.o&&e.o.pos==='below'?-22:22),pc,'600 11px Inter,sans-serif')}}
  c.textAlign='left';
 }
 c.font='11px Inter,sans-serif';c.textAlign='left';
 for(const L of szl){const tw=c.measureText(L.t).width+8,r={x1:4,x2:4+tw,y1:L.y-7,y2:L.y+7};if(!claim(r))continue;c.fillStyle=rgba(col.bg,.85);c.fillRect(r.x1,r.y1,tw,14);c.fillStyle=L.cz;c.fillText(L.t,8,L.y)}
 c.restore();
}
function zoom(f){const ts=chart.timeScale(),r=ts.getVisibleLogicalRange();if(!r)return;const c=(r.from+r.to)/2,w=Math.max(10,Math.min(grid.n*3,(r.to-r.from)*f));ts.setVisibleLogicalRange({from:c-w/2,to:c+w/2})}
$('zin').addEventListener('click',()=>zoom(0.7));$('zout').addEventListener('click',()=>zoom(1.4));
$('zfit').addEventListener('click',()=>fit());

function renderLevels(){
 const a=A.assets[st.sym],rc=refClose(),kc={res:'--res',sup:'--sup',fib:'--fib',inv:'--inv'};
 $('lv').innerHTML=[...mainLevels(a)].sort((x,y)=>y.p-x.p).map(l=>{const k=srKind(l,rc),t=isSR(l.kind)?(k==='res'?'Resistance':'Support')+': '+srLabel(l.label):l.label;
  return `<span class="dot" style="background:var(${kc[k]||'--mute'})"></span><span>${esc(t)}</span><span class="num">${esc(fmt(l.p,a.dp))}</span>`}).join('');
}
function renderText(){
 const a=A.assets[st.sym];
 $('sym').innerHTML=Object.keys(A.assets).filter(k=>C&&C[k]).map(k=>`<button data-v="${esc(k)}" aria-pressed="${k===st.sym}">${esc(A.assets[k].name||k)}</button>`).join('');
 $('tf').innerHTML=tfsOf(a).map(t=>`<button data-v="${esc(t)}" aria-pressed="${t===st.tf}">${esc(t)}</button>`).join('');
 const sc0=(a.tfs||[]).includes('1H')||!a.tfs;$('scalpsec').style.display=sc0?'':'none';document.querySelector('#layers [data-l=scalp]').style.display=sc0?'':'none';
 $('cbh').textContent=a.count_big_title||'Larger count (daily)';$('ch2').textContent=a.count_title||'Wave count (C leg)';
 const tv=a.tv||('BITGET:'+st.sym+'.P');const L=$('links');if(L)L.innerHTML=`<a href="https://www.bitget.com/futures/usdt/${encodeURIComponent(st.sym)}">Bitget</a> · <a href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tv)}">TradingView</a>`;
 $('headline').textContent=a.headline;$('bias').textContent=a.bias;
 $('keys').innerHTML=a.keys.map(k=>`<div><span>${esc(k.label)}</span><b>${esc(k.value)}</b></div>`).join('');
 $('scen').innerHTML=a.scenarios.map(s=>`<div class="sc"><div class="top"><span>${esc(s.name)}</span><span>${esc(s.prob)}%</span></div>
  <div class="meter"><i style="width:${Number(s.prob)||0}%"></i></div><p>${esc(s.path)}</p><p><small>Targets</small> ${esc(s.targets)}</p>
  <p class="inv"><b>Invalidation ${esc(s.invalid)}</b></p><p><small>${esc(s.rule)}</small></p></div>`).join('');
 $('plan').innerHTML=a.plan.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('');
 renderLevels();
 $('log').innerHTML=A.changelog.map(c=>`<p><time>${esc(when(c.t))}</time>${esc(c.text)}</p>`).join('');
 $('countbig').innerHTML=(a.count_big||[]).map(r=>`<tr><td>${esc(r[0])}</td><td><b>${esc(r[1])}</b></td><td>${esc(r[2])}</td></tr>`).join('');$('cbh').style.display=(a.count_big||[]).length?'':'none';
 $('count').innerHTML=(a.count||[]).map(r=>`<tr><td>${esc(r[0])}</td><td><b>${esc(r[1])}</b></td><td>${esc(r[2])}</td></tr>`).join('');
 const sc=scalpOf(a,st.sym);
 $('scalp').innerHTML=sc?sc.plan.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join(''):'<tr><td>No scalp levels yet.</td></tr>';
 $('slv').innerHTML=sc?[...sc.levels].sort((x,y)=>y.p-x.p).map(l=>`<span class="dot" style="background:var(--${l.kind==='liq'?'liq':'vp'})"></span><span>${esc(l.label)}</span><span class="num">${esc(fmt(l.p,a.dp))}</span>`).join(''):'';
 $('smeth').textContent=(sc&&sc.live?'Levels computed live from Bitget at '+when(sc.live)+(sc.asof?'; the zones and plan text are from '+when(sc.asof):'')+'. ':(sc&&sc.asof?'Scalp levels as of '+when(sc.asof)+'. ':''))+(A.scalpMethod||'');
 $('fund').innerHTML=(a.fundamentals||A.fundamentals).map(f=>`<li>${esc(f)}</li>`).join('');
 $('stamp').textContent='Analysis updated '+when(A.updated);
 document.querySelectorAll('#sym button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===st.sym)));
 document.querySelectorAll('#tf button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===st.tf)));
 document.querySelectorAll('#layers button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.d?degOn(x.dataset.d):!!st.layers[x.dataset.l])));
}
// Live data. REST fills recent history; the Bitget public WebSocket streams the ticker and the open candle.
// If Bitget can't be reached from this browser (some networks, regions and content blockers stop it),
// the page falls back to OKX's USDT perpetual candles, polled every few seconds. If neither answers,
// the badge says how old the prices are instead of looking frozen. Fetches are blocked inside claude.ai.
const WS_TF={'1W':'candle1W','1D':'candle1D','4H':'candle4H','1H':'candle1H','15m':'candle15m','5m':'candle5m','1m':'candle1m'};
let ws=null,wsSub=null,wsPing=null,lastTick={},wsAt=0,src=null,lastErr='';
const BG='https://api.bitget.com/api/v2/mix/market/';
const okxInst=sym=>sym.replace(/USDT$/,'-USDT-SWAP');
const SRC=[
 {id:'Bitget',
  url:(sym,tf,n,end)=>end?`${BG}history-candles?symbol=${sym}&productType=usdt-futures&granularity=${tf}&limit=200&endTime=${end}`
                         :`${BG}candles?symbol=${sym}&productType=usdt-futures&granularity=${tf}&limit=${n}`,
  rows:j=>{if(!j||j.code!=='00000')throw 0;return (j.data||[]).map(k=>({t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}))}},
 {id:'OKX',
  url:(sym,tf,n,end)=>end?`https://www.okx.com/api/v5/market/history-candles?instId=${okxInst(sym)}&bar=${tf}&limit=100&after=${end+1}`
                         :`https://www.okx.com/api/v5/market/candles?instId=${okxInst(sym)}&bar=${tf}&limit=${Math.min(n,300)}`,
  rows:j=>{if(!j||j.code!=='0')throw 0;return (j.data||[]).map(k=>({t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]})).reverse()}}
];
const sameHost=location.hostname.indexOf('claude')>=0;
// ?feed=okx or ?feed=none forces a source, for testing the fallback.
const forced=(/[?&]feed=(\w+)/.exec(location.search)||[])[1];
async function getJ(u){const ac=typeof AbortController!=='undefined'?new AbortController():null;const tm=setTimeout(()=>{try{ac&&ac.abort()}catch(e){}},8000);
 try{const r=await fetch(u,ac?{signal:ac.signal}:{});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(tm)}}
// Candles oldest first, from the source that worked last, then the others in order.
async function getRows(sym,tf,n,end){
 if(sameHost)throw 0;
 const pool=forced?SRC.filter(x=>x.id.toLowerCase()===forced.toLowerCase()):SRC;const order=src?[src,...pool.filter(x=>x!==src)]:pool;let err='';
 for(const S of order){try{const r=S.rows(await getJ(S.url(sym,tf,n,end)));if(!r.length&&!end)throw new Error('empty');src=S;return r}catch(e){err+=S.id+': '+(e&&e.message||'blocked')+'. '}}
 lastErr=err;throw new Error(err);
}
function setFeed(on){const f=$('feed');
 if(on){f.textContent=src&&src.id!=='Bitget'&&!(ws&&ws.readyState===1&&Date.now()-wsAt<15000)?'live · '+src.id:'live';f.className='badge live';
  f.title=src&&src.id!=='Bitget'?'Bitget did not answer from this browser, so prices come from OKX USDT perpetuals (they track Bitget within a few dollars).':'Live Bitget USDT-M perpetual prices.'}
 else{const t=C&&C.fetched?when(C.fetched):'';f.textContent=t?'prices as of '+t:'snapshot';f.className='badge stale';
  f.title=(sameHost?'Live prices are blocked inside claude.ai; this page shows the candles saved at the last hourly refresh.':'Could not reach Bitget or OKX from this browser. '+lastErr)+' Tap to retry.'}}
// History: the newest candles first, then older pages, so you can scroll back months.
const DEPTH={'1m':1000,'5m':1500,'15m':2000,'1H':1500,'4H':1100,'1D':1000,'1W':400},deep={};let refit=true,fails=0,lastPull=0;
async function loadDeep(sym,tf){
 const key=sym+tf;if(deep[key])return;deep[key]=1;
 let rows=null;
 try{
  rows=await getRows(sym,tf,200);
  liveOK=true;fails=0;setFeed(true);
  const show=()=>{const cur=live[key]||[];const m=new Map();for(const x of rows)m.set(x.t,x);for(const x of cur)if(x.t>=rows[rows.length-1].t)m.set(x.t,x);
   live[key]=[...m.values()].sort((x,y)=>x.t-y.t);if(sym===st.sym&&tf===st.tf){render(fin&&refit);if(fin)refit=false}};
  let fin=false;show();
  for(let i=0;i<20&&rows.length<(DEPTH[tf]||500);i++){
   const older=(await getRows(sym,tf,200,rows[0].t-1)).filter(x=>x.t<rows[0].t);
   if(!older.length)break;rows=[...older,...rows];
  }
  fin=true;show();deep[key]=2;
 }catch(e){deep[key]=0;if(!rows){liveOK=false;fails++;setFeed(false)}}
}
async function pull(force){
 // Retry a failed feed every 30 s (backing off to 2 min), so a dropped connection recovers by itself.
 if(liveOK===false&&!force&&Date.now()-lastPull<Math.min(30000*fails,120000))return;
 const wsLive=ws&&ws.readyState===1&&Date.now()-wsAt<10000;
 if(!force&&wsLive&&Date.now()-lastPull<15000)return;
 lastPull=Date.now();
 const sym=st.sym,tf=st.tf,key=sym+tf;
 if(!deep[key]){loadDeep(sym,tf);return}
 try{
  const nb=(await getRows(sym,tf,5)).slice(-5);if(!nb.length)throw 0;
  liveOK=true;fails=0;setFeed(true);pullAuto(false);
  let grew=false,last=null;for(const k of nb){const b=mergeBar(sym,tf,[k.t,k.o,k.h,k.l,k.c]);if(b)last=b;if(b&&sym===st.sym&&tf===st.tf&&cs){try{cs.update({time:sec(b.t),open:b.o,high:b.h,low:b.l,close:b.c})}catch(e){grew=true}}}
  if(sym===st.sym&&tf===st.tf){grid.n=bars(sym,tf).length;if(grew)render(false);if(last&&!wsLive)$('px').textContent=fmt(last.c,A.assets[sym].dp);showOHLC(null);dirty=true}
 }catch(e){if(!wsLive){liveOK=false;fails++;setFeed(false)}}
}
function mergeBar(sym,tf,k){
 const key=sym+tf;if(!live[key])live[key]=bars(sym,tf).map(x=>({...x}));
 const arr=live[key],b={t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4]},last=arr[arr.length-1];
 if(!last||b.t>last.t)arr.push(b);else if(b.t===last.t)arr[arr.length-1]=b;else return null;
 return b;
}
function subscribe(){
 if(!ws||ws.readyState!==1)return;
 const args=[{instType:'USDT-FUTURES',channel:WS_TF[st.tf],instId:st.sym},{instType:'USDT-FUTURES',channel:'ticker',instId:st.sym}];
 if(wsSub)ws.send(JSON.stringify({op:'unsubscribe',args:wsSub}));
 ws.send(JSON.stringify({op:'subscribe',args}));wsSub=args;
}
let wsFails=0;
function openWS(){
 try{ws=new WebSocket('wss://ws.bitget.com/v2/ws/public')}catch(e){ws=null;return}
 ws.onopen=()=>{wsFails=0;subscribe();clearInterval(wsPing);wsPing=setInterval(()=>{try{ws.send('ping')}catch(e){}},25000)};
 ws.onmessage=ev=>{
  wsAt=Date.now();if(ev.data==='pong')return;let m;try{m=JSON.parse(ev.data)}catch(e){return}
  if(!m.arg||!m.data)return;const sym=m.arg.instId,ch=m.arg.channel;
  if(ch==='ticker'){const p=+(m.data[0]&&m.data[0].lastPr);if(p&&sym===st.sym){lastTick[sym]=p;$('px').textContent=fmt(p,A.assets[sym].dp)}setFeed(true);return}
  const tf=Object.keys(WS_TF).find(k=>WS_TF[k]===ch);if(!tf)return;
  setFeed(true);
  for(const k of m.data){const b=mergeBar(sym,tf,k);
   if(b&&sym===st.sym&&tf===st.tf&&cs){try{cs.update({time:sec(b.t),open:b.o,high:b.h,low:b.l,close:b.c})}catch(e){}if(grid.n)grid.n=bars(sym,tf).length;dirty=true}}
  if(sym===st.sym&&tf===st.tf)showOHLC(null);
 };
 ws.onclose=()=>{clearInterval(wsPing);wsSub=null;setTimeout(openWS,wsFails++<5?5000:60000)};
 ws.onerror=()=>{try{ws.close()}catch(e){}};
}
const switchTo=()=>{refit=true;renderText();render(true);pull(true);subscribe();if(liveOK)pullAuto(true)};
$('sym').addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.v;if(!v)return;st.sym=v;fixTF();save();switchTo()});
function fixTF(){const a=A.assets[st.sym],t=tfsOf(a);if(!t.includes(st.tf))st.tf=a.tf0&&t.includes(a.tf0)?a.tf0:t.includes('4H')?'4H':t[0]}
$('tf').addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.v;if(!v)return;st.tf=v;save();switchTo()});
$('layers').addEventListener('click',e=>{const bt=e.target.closest&&e.target.closest('button'),d=bt&&bt.dataset.d;if(d){const g=degSet();g[d]=!degOn(d);save();renderText();render(false);chart.priceScale('right').applyOptions({autoScale:true});return}const l=bt&&bt.dataset.l;if(!l)return;st.layers[l]=!st.layers[l];save();renderText();render(false);chart.priceScale('right').applyOptions({autoScale:true})});
addEventListener('keydown',e=>{const tfs=tfsOf(A&&A.assets[st.sym]);if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
 const i=tfs.indexOf(st.tf)+(e.key==='ArrowRight'?1:-1);if(tfs[i]){st.tf=tfs[i];save();switchTo()}});
const re=()=>{colours();if(chart){chart.remove();chart=null;makeChart();render(true)}};
new MutationObserver(re).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',re)}catch(e){}

async function boot(){
 try{
  const [a,c]=await Promise.all([fetch('analysis.json',{cache:'no-store'}).then(r=>r.json()),fetch('candles.json',{cache:'no-store'}).then(r=>r.json())]);
  A=a;C=c;
 }catch(e){$('headline').textContent='Could not load the analysis files.';return}
 if(!A.assets[st.sym]||!C[st.sym])st.sym=Object.keys(A.assets).find(k=>C[k]);fixTF();
 if(!LW){$('headline').textContent='The chart library did not load. Reload the page.';return}
 colours();renderText();makeChart();render(true);setFeed(false);pull(true);setInterval(()=>pull(false),5000);if(!sameHost&&!forced)openWS();
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pull(true);if(!sameHost&&(!ws||ws.readyState>1))openWS()}});
 $('feed').addEventListener('click',()=>{if(!sameHost){fails=0;pull(true)}});
 $('foot').innerHTML='Candles: Bitget USDT-M perpetuals (OKX perpetuals if Bitget is unreachable). Saved snapshot read '+esc(when(C.fetched))+'. Charts by <a href="https://www.tradingview.com/">TradingView</a> Lightweight Charts. Drag to scroll; pinch or use + and − to zoom; drag the price scale up or down to stretch it, double-tap it to auto-fit; Fit resets both. Probabilities, not certainty; not financial advice. Live charts: <span id="links"></span>.';renderText();
}
boot();
}

// Chart fills the window under the controls on any screen size (phone to TV).
function sizeChart(){const c=document.getElementById('chart'),lg=document.querySelector('#mapview .legend');if(!c||c.offsetParent===null)return;
 const top=c.getBoundingClientRect().top+window.scrollY,bot=lg?lg.offsetHeight+4:44;
 document.documentElement.style.setProperty('--ctop',Math.round(top)+'px');document.documentElement.style.setProperty('--cbot',Math.round(bot)+'px')}
window.addEventListener('resize',sizeChart);window.addEventListener('load',sizeChart);
document.addEventListener('DOMContentLoaded',sizeChart);setTimeout(sizeChart,300);setTimeout(sizeChart,1500);
try{new ResizeObserver(sizeChart).observe(document.querySelector('#mapview .bar')||document.body)}catch(e){}
