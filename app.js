// BTC & ETH wave map. Candles and axes: TradingView Lightweight Charts (lw.js, Apache-2.0).
{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='wavemap.v1';
let st={sym:'BTCUSDT',tf:'4H',layers:{waves:true,levels:true,fib:true,plan:false}};
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s&&typeof s==='object')Object.assign(st,s)}catch(e){}
if(!st.layers||typeof st.layers!=='object')st.layers={waves:true,levels:true,fib:true,plan:false,scalp:true};
if(st.layers.scalp===undefined)st.layers.scalp=true;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let A=null,C=null,live={},liveOK=null,col={},mode=null,anchor=null;
const DKEY=()=>'wavemap.draw.'+st.sym;
function loadD(){try{return JSON.parse(localStorage.getItem(DKEY())||'[]')}catch(e){return[]}}
function saveD(d){try{localStorage.setItem(DKEY(),JSON.stringify(d))}catch(e){}}
const fmt=(v,dp)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp});
const when=t=>new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});

// Chart: TradingView Lightweight Charts for candles, axes, crosshair, pan and zoom.
// Waves, zones and labels are drawn on a canvas overlay that follows the chart.
const LW=window.LightweightCharts;
function colours(){
 const p=$('probe'),out={};
 for(const n of ['bg','ink','mute','line','panel','acc','up','dn','res','sup','fib','inv','stop','tp','entry','liq','vp']){
  p.style.color=`var(--${n})`;out[n]=getComputedStyle(p).color||'#888';
 }
 col=out;
}
const rgba=(c,a)=>{const m=String(c).match(/[\d.]+/g);return m&&m.length>=3?`rgba(${m[0]},${m[1]},${m[2]},${a})`:c};
function bars(sym,tf){
 if(live[sym+tf])return live[sym+tf];
 const d=C&&C[sym]&&C[sym][tf];if(!d)return[];
 return d.c.map((k,i)=>({t:d.t0+i*d.step,o:k[0],h:k[1],l:k[2],c:k[3]}));
}
const STEP={'1D':864e5,'4H':144e5,'1H':36e5,'15m':9e5};
let chart=null,cs=null,extra=[],plines=[],grid={t0:0,step:9e5,n:0},ov=null,octx=null,dirty=true,lastKey='',resetNext=true;
const sec=ms=>Math.round(ms/1000);
const idx=ms=>(ms-grid.t0)/grid.step;                     // fractional bar index (logical)
const snap=ms=>grid.t0+Math.round(idx(ms))*grid.step;
const floorT=ms=>grid.t0+Math.floor(idx(ms)+1e-9)*grid.step;
function lineStyle(k){return k==='fib'?2:(k==='tp'||k==='entry'||k==='liq'||k==='vp')?1:0}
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
  const get=async(tf,n)=>{const r=await fetch(`https://api.bitget.com/api/v2/mix/market/candles?symbol=${sym}&productType=usdt-futures&granularity=${tf}&limit=${n}`);const j=await r.json();
   return j.data.map(k=>({t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}))};
  const [h1,m15]=await Promise.all([get('1H',100),get('15m',100)]);if(h1.length<20||m15.length<20)return;
  buildAuto(sym,h1,m15);if(sym===st.sym){renderText();if(st.tf==='1H'||st.tf==='15m')render(false)}
 }catch(e){}
}
// The scalp layer to show: written levels while fresh, live levels once they are over 90 minutes old.
function scalpOf(a,sym){
 const sc=a.scalp,au=autoSc[sym];
 const fresh=!/autoscalp/.test(location.search)&&sc&&sc.asof&&Date.now()-new Date(sc.asof).getTime()<90*60e3;
 if(au&&!fresh)return{levels:au.levels,zones:sc?sc.zones:[],plan:sc?sc.plan:[],asof:sc&&sc.asof,live:au.asof};
 return sc?{...sc,live:0}:null;
}
function activeLines(a){
 const ln=[];
 a.levels.forEach(l=>{if((l.kind==='fib'&&st.layers.fib)||(l.kind!=='fib'&&st.layers.levels))ln.push(l)});
 if(st.layers.plan)(a.plan_lines||[]).forEach(l=>ln.push(l));
 const sc=scalpOf(a,st.sym);if(st.layers.scalp&&(st.tf==='1H'||st.tf==='15m')&&sc)(sc.levels||[]).forEach(l=>ln.push(l));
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
 chart.subscribeClick(onTap);
 const loop=()=>{tick();requestAnimationFrame(loop)};requestAnimationFrame(loop);
}
// Prices the default view must show: (4)/(5) targets and zones, plus key levels near price.
function keyPrices(){
 if(!A)return[];const a=A.assets[st.sym],b=bars(st.sym,st.tf);if(!b.length)return[];
 const last=b[b.length-1].c,band=(st.tf==='1H'||st.tf==='15m')?0.08:0.15,out=[];
 if(st.layers.waves){(a.projection||[]).forEach(q=>out.push(q.p));(a.proj_zones||[]).forEach(z=>{out.push(z.from,z.to)})}
 activeLines(a).forEach(l=>{if(Math.abs(l.p/last-1)<=band)out.push(l.p)});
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
 const a=A.assets[st.sym],b=bars(st.sym,st.tf),dp=a.dp;
 let oldRange=null;const oldT0=grid.t0;
 if(!resetView){try{oldRange=chart.timeScale().getVisibleLogicalRange()}catch(e){}}
 extra.forEach(s=>{try{chart.removeSeries(s)}catch(e){}});extra=[];
 plines.forEach(o=>{try{cs.removePriceLine(o.pl)}catch(e){}});plines=[];
 if(!b.length){cs.setData([]);return}
 grid={t0:b[0].t,step:b.length>1?b[1].t-b[0].t:STEP[st.tf],n:b.length};
chart.applyOptions({timeScale:{timeVisible:st.tf!=='1D',secondsVisible:false}});
 cs.applyOptions({priceFormat:{type:'price',precision:dp,minMove:1/10**dp}});
 cs.setData(b.map(k=>({time:sec(k.t),open:k.o,high:k.h,low:k.l,close:k.c})));
 const lastT=b[b.length-1].t;
 // future whitespace so projections and drawings have room to the right
 let endT=lastT+12*grid.step;
 if(st.layers.waves)(a.projection||[]).forEach(q=>{endT=Math.max(endT,snap(q.t)+10*grid.step)});
 (a.proj_zones||[]).forEach(z=>{endT=Math.max(endT,snap(z.t2)+4*grid.step)});
 endT=Math.min(endT,lastT+Math.max(60,b.length)*grid.step);
 const ws=[];for(let t=lastT+grid.step;t<=endT;t+=grid.step)ws.push({time:sec(t)});
 const base={lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false};
 const pad=chart.addLineSeries({...base,color:'rgba(0,0,0,0)',autoscaleInfoProvider:()=>null});pad.setData(ws);extra.push(pad);
 // wave zigzag
 if(st.layers.waves){
  const pts=[];for(const w of a.waves){if(w.t<grid.t0||w.t>lastT+grid.step)continue;let t=floorT(w.t);
   if(pts.length&&t<=pts[pts.length-1].t)t=pts[pts.length-1].t+grid.step;pts.push({t,p:w.p})}
  if(pts.length>1){const s=chart.addLineSeries({...base,color:col.fib,lineWidth:2,lineStyle:2});s.setData(pts.map(x=>({time:sec(x.t),value:x.p})));extra.push(s)}
  const pr=a.projection||[];
  if(pr.length&&pts.length){const q=[pts[pts.length-1]];
   for(const o of pr){let t=snap(o.t);if(t<=q[q.length-1].t)t=q[q.length-1].t+grid.step;q.push({t,p:o.p})}
   const s=chart.addLineSeries({...base,color:col.acc,lineWidth:2,lineStyle:2});s.setData(q.map(x=>({time:sec(x.t),value:x.p})));extra.push(s)}
 }
 // levels as price lines (labels on the right axis, like TradingView)
 for(const l of activeLines(a)){const c=col[l.kind]||col.mute;
  const pl=cs.createPriceLine({price:l.p,color:c,lineWidth:(l.kind==='inv'||l.kind==='stop')?2:1,lineStyle:lineStyle(l.kind),axisLabelVisible:true,title:l.label,axisLabelColor:c,axisLabelTextColor:'#fff'});
  plines.push({pl,l,shown:true})}
 // your drawings
 for(const d of loadD()){
  if(d.type==='h'){const pl=cs.createPriceLine({price:d.p,color:col.ink,lineWidth:2,lineStyle:0,axisLabelVisible:true,title:'',axisLabelColor:col.ink,axisLabelTextColor:col.bg});plines.push({pl,l:{p:d.p,kind:'mine'},shown:true,mine:true})}
  else{let t1=snap(d.t1),t2=snap(d.t2);if(t1===t2)continue;if(t1>t2){[t1,t2]=[t2,t1];[d.p1,d.p2]=[d.p2,d.p1]}
   if(t1<grid.t0||t2>endT)continue;
   const s=chart.addLineSeries({...base,color:col.ink,lineWidth:2,autoscaleInfoProvider:()=>null});s.setData([{time:sec(t1),value:d.p1},{time:sec(t2),value:d.p2}]);extra.push(s)}
 }
 if(resetView)fit();
 else if(oldRange){const sh=(oldT0-grid.t0)/grid.step;chart.timeScale().setVisibleLogicalRange({from:oldRange.from+sh,to:oldRange.to+sh})}
 $('px').textContent=fmt(b[b.length-1].c,dp);showOHLC(null);dirty=true;
}
function fit(){
 const a=A.assets[st.sym],n=grid.n;let e=n+8;
 if(st.layers.waves)(a.projection||[]).forEach(q=>{e=Math.max(e,Math.min(idx(snap(q.t))+5,n*1.6))});
 chart.priceScale('right').applyOptions({autoScale:true});
 chart.timeScale().setVisibleLogicalRange({from:-1,to:e});dirty=true;
}
// Hide labels that would sit on top of each other; the most important level wins.
function declutter(){
 // axis tags must not cover the live price tag; titles sit inside the chart, so only titles collide with titles
 const ax=[],ti=[];const b=bars(st.sym,st.tf);if(b.length){const y=cs.priceToCoordinate(b[b.length-1].c);if(y!==null)ax.push(y)}
 const order=[...plines].sort((x,y)=>(x.mine?-1:prio(x.l.kind))-(y.mine?-1:prio(y.l.kind)));
 for(const o of order){const y=cs.priceToCoordinate(o.l.p),ok=y!==null;
  const showT=ok&&!ti.some(t=>Math.abs(t-y)<15),showA=ok&&!ax.some(t=>Math.abs(t-y)<15);
  if(showT)ti.push(y);if(showA)ax.push(y);
  const k=showA+'|'+showT;if(k!==o.k){o.k=k;o.pl.applyOptions({axisLabelVisible:showA,title:showT&&!o.mine?o.l.label:''})}}
}
function tick(){
 if(!chart||!A)return;const box=$('chart'),W=box.clientWidth,H=box.clientHeight;
 const r=chart.timeScale().getVisibleLogicalRange();
 const key=[W,H,r&&r.from.toFixed(2),r&&r.to.toFixed(2),cs.priceToCoordinate(1000),cs.priceToCoordinate(2000),st.sym,st.tf].join('|');
 if(!dirty&&key===lastKey)return;dirty=false;lastKey=key;declutter();drawOverlay(W,H);
}
function drawOverlay(W,H){
 const dpr=window.devicePixelRatio||1;if(ov.width!==Math.round(W*dpr)||ov.height!==Math.round(H*dpr)){ov.width=Math.round(W*dpr);ov.height=Math.round(H*dpr)}
 const c=octx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 const a=A.assets[st.sym],dp=a.dp,b=bars(st.sym,st.tf);if(!b.length)return;
 const pw=W-chart.priceScale('right').width(),ph=H-chart.timeScale().height();
 const X=ms=>chart.timeScale().logicalToCoordinate(idx(ms)),Y=p=>cs.priceToCoordinate(p);
 c.save();c.beginPath();c.rect(0,0,pw,ph);c.clip();c.textBaseline='middle';
 // scalp zones (1H/15m)
 const scz=scalpOf(a,st.sym);if(st.layers.scalp&&(st.tf==='1H'||st.tf==='15m')&&scz){
  for(const z of scz.zones||[]){const y1=Y(Math.max(z.from,z.to)),y2=Y(Math.min(z.from,z.to));if(y1===null||y2===null)continue;
   const cz=z.side==='short'?col.dn:col.up;c.fillStyle=rgba(cz,.14);c.fillRect(0,y1,pw,Math.max(2,y2-y1));
   c.font='11px Inter,sans-serif';c.textAlign='left';const tw=c.measureText(z.label).width;c.fillStyle=rgba(col.bg,.75);c.fillRect(4,(y1+y2)/2-7,tw+8,14);c.fillStyle=cz;c.fillText(z.label,8,(y1+y2)/2)}}
 if(st.layers.waves){
  // projected zones
  for(const z of a.proj_zones||[]){const x1=X(floorT(z.t1)),x2=X(snap(z.t2)),y1=Y(Math.max(z.from,z.to)),y2=Y(Math.min(z.from,z.to));
   if([x1,x2,y1,y2].some(v=>v===null))continue;c.fillStyle=rgba(col.fib,.12);c.fillRect(x1,y1,Math.max(2,x2-x1),Math.max(2,y2-y1));
   c.strokeStyle=col.fib;c.setLineDash([3,3]);c.strokeRect(x1,y1,Math.max(2,x2-x1),Math.max(2,y2-y1));c.setLineDash([]);
   c.font='11px Inter,sans-serif';c.textAlign='left';const zw=c.measureText(z.label).width;c.fillStyle=rgba(col.bg,.8);c.fillRect(Math.max(2,x1),y1-17,zw+8,14);c.fillStyle=col.fib;c.fillText(z.label,Math.max(6,x1+4),y1-10)}
  // wave labels
  c.textAlign='center';
  for(const w of a.waves){if(w.t<grid.t0)continue;const x=X(floorT(w.t)),y=Y(w.p);if(x===null||y===null||x<-30||x>pw+30)continue;
   const up=w.pos==='above',big=w.deg==='big';
   c.font=(big?'600 15px':w.deg==='mid'?'600 13px':'12px')+' "Space Grotesk",Inter,sans-serif';c.fillStyle=w.deg==='small'?col.mute:col.ink;
   const ty=up?y-12:y+12;c.fillText(w.label,x,ty);c.font='11px Inter,sans-serif';c.fillStyle=col.mute;c.fillText(fmt(w.p,dp),x,up?ty-14:ty+14)}
  // projection points
  for(const q of a.projection||[]){const x=X(snap(q.t)),y=Y(q.p);if(x===null||y===null)continue;const up=q.pos!=='below',t2=q.text||fmt(q.p,dp);
   c.fillStyle=col.acc;c.beginPath();c.arc(x,y,3.5,0,7);c.fill();
   c.font='600 13px "Space Grotesk",Inter,sans-serif';const ty=up?y-12:y+12;c.fillText(q.label,x,ty);
   c.font='11px Inter,sans-serif';const half=c.measureText(t2).width/2+4,cx=Math.max(half,Math.min(pw-half,x)),yy=up?ty-14:ty+14;
   c.fillStyle=rgba(col.bg,.85);c.fillRect(cx-half,yy-7,half*2,14);c.fillStyle=col.acc;c.fillText(t2,cx,yy)}
  c.textAlign='left';
 }
 if(anchor){const x=X(anchor.t),y=Y(anchor.p);if(x!==null&&y!==null){c.fillStyle=col.ink;c.beginPath();c.arc(x,y,4.5,0,7);c.fill()}}
 c.restore();
}
// Drawing: tap once for a horizontal line, twice for a trend line.
function onTap(p){
 if(!mode||!p||!p.point)return;const pr=cs.coordinateToPrice(p.point.y);if(pr===null)return;
 const lg=chart.timeScale().coordinateToLogical(p.point.x);if(lg===null)return;const t=grid.t0+Math.round(lg)*grid.step;
 const d=loadD();
 if(mode==='h'){d.push({type:'h',p:+pr.toFixed(4)});saveD(d);setMode(null);render(false);return}
 if(!anchor){anchor={t,p:pr};dirty=true;return}
 d.push({type:'t',t1:anchor.t,p1:anchor.p,t2:t,p2:pr});saveD(d);anchor=null;setMode(null);render(false);
}
function setMode(m){mode=mode===m?null:m;anchor=null;dirty=true;
 $('dh').setAttribute('aria-pressed',String(mode==='h'));$('dt').setAttribute('aria-pressed',String(mode==='t'));
 $('hint').textContent=mode==='h'?'Tap the chart where the line goes.':mode==='t'?'Tap the start, then the end of the trend line.':''}
$('dh').addEventListener('click',()=>setMode('h'));$('dt').addEventListener('click',()=>setMode('t'));
$('dundo').addEventListener('click',()=>{const d=loadD();d.pop();saveD(d);anchor=null;render(false)});
function zoom(f){const ts=chart.timeScale(),r=ts.getVisibleLogicalRange();if(!r)return;const c=(r.from+r.to)/2,w=Math.max(10,Math.min(grid.n*3,(r.to-r.from)*f));ts.setVisibleLogicalRange({from:c-w/2,to:c+w/2})}
$('zin').addEventListener('click',()=>zoom(0.7));$('zout').addEventListener('click',()=>zoom(1.4));
$('zfit').addEventListener('click',()=>fit());

function renderText(){
 const a=A.assets[st.sym];
 $('sym').innerHTML=Object.keys(A.assets).filter(k=>C&&C[k]).map(k=>`<button data-v="${esc(k)}" aria-pressed="${k===st.sym}">${esc(A.assets[k].name||k)}</button>`).join('');
 $('headline').textContent=a.headline;$('bias').textContent=a.bias;
 $('keys').innerHTML=a.keys.map(k=>`<div><span>${esc(k.label)}</span><b>${esc(k.value)}</b></div>`).join('');
 $('scen').innerHTML=a.scenarios.map(s=>`<div class="sc"><div class="top"><span>${esc(s.name)}</span><span>${esc(s.prob)}%</span></div>
  <div class="meter"><i style="width:${Number(s.prob)||0}%"></i></div><p>${esc(s.path)}</p><p><small>Targets</small> ${esc(s.targets)}</p>
  <p class="inv"><b>Invalidation ${esc(s.invalid)}</b></p><p><small>${esc(s.rule)}</small></p></div>`).join('');
 $('plan').innerHTML=a.plan.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('');
 const kc={res:'--res',sup:'--sup',fib:'--fib',inv:'--inv'};
 $('lv').innerHTML=[...a.levels].sort((x,y)=>y.p-x.p).map(l=>`<span class="dot" style="background:var(${kc[l.kind]||'--mute'})"></span><span>${esc(l.label)}</span><span class="num">${esc(fmt(l.p,a.dp))}</span>`).join('');
 $('log').innerHTML=A.changelog.map(c=>`<p><time>${esc(when(c.t))}</time>${esc(c.text)}</p>`).join('');
 $('count').innerHTML=(a.count||[]).map(r=>`<tr><td>${esc(r[0])}</td><td><b>${esc(r[1])}</b></td><td>${esc(r[2])}</td></tr>`).join('');
 const sc=scalpOf(a,st.sym);
 $('scalp').innerHTML=sc?sc.plan.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join(''):'<tr><td>No scalp levels yet.</td></tr>';
 $('slv').innerHTML=sc?[...sc.levels].sort((x,y)=>y.p-x.p).map(l=>`<span class="dot" style="background:var(--${l.kind==='liq'?'liq':'vp'})"></span><span>${esc(l.label)}</span><span class="num">${esc(fmt(l.p,a.dp))}</span>`).join(''):'';
 $('smeth').textContent=(sc&&sc.live?'Levels computed live from Bitget at '+when(sc.live)+'; the zones and plan text are from '+when(sc.asof)+'. ':(sc&&sc.asof?'Scalp levels as of '+when(sc.asof)+'. ':''))+(A.scalpMethod||'');
 $('fund').innerHTML=A.fundamentals.map(f=>`<li>${esc(f)}</li>`).join('');
 $('stamp').textContent='Analysis updated '+when(A.updated);
 document.querySelectorAll('#sym button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===st.sym)));
 document.querySelectorAll('#tf button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===st.tf)));
 document.querySelectorAll('#layers button').forEach(x=>x.setAttribute('aria-pressed',String(!!st.layers[x.dataset.l])));
}
// Live data. REST fills recent history; the Bitget public WebSocket streams the ticker and the open candle.
// Both are blocked on claude.ai (the page then keeps its snapshot) and work where the page is hosted openly.
const WS_TF={'1D':'candle1D','4H':'candle4H','1H':'candle1H','15m':'candle15m'};
let ws=null,wsSub=null,wsPing=null,lastTick={};
function setFeed(on){$('feed').textContent=on?'live':'snapshot '+(C&&C.fetched?new Date(C.fetched).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'');$('feed').className=on?'badge live':'badge'}
async function pull(){
 if(liveOK===false)return;
 const sym=st.sym,tf=st.tf;
 try{
  const r=await fetch(`https://api.bitget.com/api/v2/mix/market/candles?symbol=${sym}&productType=usdt-futures&granularity=${tf}&limit=200`);
  const j=await r.json();if(!j.data||!j.data.length)throw 0;
  const old=bars(sym,tf),nb=j.data.map(k=>({t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4]}));
  live[sym+tf]=nb;liveOK=true;setFeed(true);pullAuto(false);
  if(sym===st.sym&&tf===st.tf){
   if(old.length&&old[0].t===nb[0].t&&old.length===nb.length){const k=nb[nb.length-1];cs.update({time:sec(k.t),open:k.o,high:k.h,low:k.l,close:k.c});$('px').textContent=fmt(lastTick[sym]||k.c,A.assets[sym].dp);dirty=true}
   else render(false)}
 }catch(e){liveOK=false;if(!ws||ws.readyState!==1)setFeed(false)}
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
function openWS(){
 try{ws=new WebSocket('wss://ws.bitget.com/v2/ws/public')}catch(e){ws=null;return}
 ws.onopen=()=>{subscribe();clearInterval(wsPing);wsPing=setInterval(()=>{try{ws.send('ping')}catch(e){}},25000)};
 ws.onmessage=ev=>{
  if(ev.data==='pong')return;let m;try{m=JSON.parse(ev.data)}catch(e){return}
  if(!m.arg||!m.data)return;const sym=m.arg.instId,ch=m.arg.channel;
  if(ch==='ticker'){const p=+(m.data[0]&&m.data[0].lastPr);if(p&&sym===st.sym){lastTick[sym]=p;$('px').textContent=fmt(p,A.assets[sym].dp)}setFeed(true);return}
  const tf=Object.keys(WS_TF).find(k=>WS_TF[k]===ch);if(!tf)return;
  setFeed(true);
  for(const k of m.data){const b=mergeBar(sym,tf,k);
   if(b&&sym===st.sym&&tf===st.tf&&cs){try{cs.update({time:sec(b.t),open:b.o,high:b.h,low:b.l,close:b.c})}catch(e){}if(grid.n)grid.n=bars(sym,tf).length;dirty=true}}
  if(sym===st.sym&&tf===st.tf)showOHLC(null);
 };
 ws.onclose=()=>{clearInterval(wsPing);wsSub=null;setTimeout(openWS,5000)};
 ws.onerror=()=>{try{ws.close()}catch(e){}};
}
const switchTo=()=>{anchor=null;mode=null;setMode(null);renderText();render(true);pull();subscribe();if(liveOK)pullAuto(true)};
$('sym').addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.v;if(!v)return;st.sym=v;save();switchTo()});
$('tf').addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.v;if(!v)return;st.tf=v;save();switchTo()});
$('layers').addEventListener('click',e=>{const l=e.target.dataset&&e.target.dataset.l;if(!l)return;st.layers[l]=!st.layers[l];save();renderText();render(false);chart.priceScale('right').applyOptions({autoScale:true})});
addEventListener('keydown',e=>{const tfs=['1D','4H','1H','15m'];if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
 const i=tfs.indexOf(st.tf)+(e.key==='ArrowRight'?1:-1);if(tfs[i]){st.tf=tfs[i];save();switchTo()}});
const re=()=>{colours();if(chart){chart.remove();chart=null;makeChart();render(true)}};
new MutationObserver(re).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',re)}catch(e){}

async function boot(){
 try{
  const [a,c]=await Promise.all([fetch('analysis.json',{cache:'no-store'}).then(r=>r.json()),fetch('candles.json',{cache:'no-store'}).then(r=>r.json())]);
  A=a;C=c;
 }catch(e){$('headline').textContent='Could not load the analysis files.';return}
 if(!A.assets[st.sym]||!C[st.sym])st.sym=Object.keys(A.assets).find(k=>C[k]);if(!['1D','4H','1H','15m'].includes(st.tf))st.tf='4H';
 if(!LW){$('headline').textContent='The chart library did not load. Reload the page.';return}
 colours();renderText();makeChart();render(true);pull();setInterval(pull,15000);if(location.hostname.indexOf('claude')<0)openWS();
 $('foot').innerHTML='Candles: Bitget USDT-M perpetuals, read '+esc(when(C.fetched))+'. Charts by <a href="https://www.tradingview.com/">TradingView</a> Lightweight Charts. Drag to scroll; pinch or use + and − to zoom; drag the price scale up or down to stretch it, double-tap it to auto-fit; Fit resets both. Line and Trend draw on the chart and stay saved on this device. Probabilities, not certainty; not financial advice. Live charts: <a href="https://www.bitget.com/futures/usdt/BTCUSDT">Bitget</a> · <a href="https://www.tradingview.com/chart/?symbol=BITGET:BTCUSDT.P">TradingView</a>.';
}
boot();
}
