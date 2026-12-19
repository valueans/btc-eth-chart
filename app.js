// BTC & ETH wave map: self-contained canvas chart (no external libraries).
{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='wavemap.v1';
let st={sym:'BTCUSDT',tf:'4H',layers:{waves:true,levels:true,fib:true,plan:false}};
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s&&typeof s==='object')Object.assign(st,s)}catch(e){}
if(!st.layers||typeof st.layers!=='object')st.layers={waves:true,levels:true,fib:true,plan:false,scalp:true};
if(st.layers.scalp===undefined)st.layers.scalp=true;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let A=null,C=null,live={},liveOK=null,view=null,hover=-1,hoverY=-1,col={},G=null,mode=null,anchor=null;
const DKEY=()=>'wavemap.draw.'+st.sym;
function loadD(){try{return JSON.parse(localStorage.getItem(DKEY())||'[]')}catch(e){return[]}}
function saveD(d){try{localStorage.setItem(DKEY(),JSON.stringify(d))}catch(e){}}
const fmt=(v,dp)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp});
const when=t=>new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});

// Resolve CSS colours (light-dark() etc.) to plain rgb for the canvas.
function colours(){
 const p=$('probe'),out={};
 for(const n of ['bg','ink','mute','line','panel','acc','up','dn','res','sup','fib','inv','stop','tp','entry','liq','vp']){
  p.style.color=`var(--${n})`;out[n]=getComputedStyle(p).color||'#888';
 }
 col=out;
}
function bars(sym,tf){
 if(live[sym+tf])return live[sym+tf];
 const d=C&&C[sym]&&C[sym][tf];if(!d)return[];
 return d.c.map((k,i)=>({t:d.t0+i*d.step,o:k[0],h:k[1],l:k[2],c:k[3]}));
}
function barIndex(b,ms){
 if(!b.length)return -1;const step=b.length>1?b[1].t-b[0].t:1;
 const i=Math.floor((ms-b[0].t)/step);
 return i>=0&&i<b.length?i:-1;
}
function xi(b,ms){const step=b.length>1?b[1].t-b[0].t:1;return (ms-b[0].t)/step}
function defaultView(b,a){const n=b.length;let e=n+3;
 if(a&&a.projection&&st.tf!=='15m'){for(const q of a.projection){const i=xi(b,q.t);if(i>e-8)e=Math.min(i+8,n*1.6)}}
 return{s:0,e}}

const cv=$('cv'),ctx=cv.getContext('2d');
function draw(){
 if(!A||!C)return;
 const a=A.assets[st.sym],b=bars(st.sym,st.tf),dp=a.dp;
 const r=cv.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
 const W=Math.max(300,r.width||cv.parentNode.clientWidth||360),H=Math.max(300,r.height||cv.parentNode.clientHeight||360);
 cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle=col.bg;ctx.fillRect(0,0,W,H);
 if(!b.length){ctx.fillStyle=col.mute;ctx.font='14px Inter,sans-serif';ctx.fillText('No candles for this timeframe.',16,30);return}
 if(!view)view=defaultView(b,a);
 const padR=W<500?66:80,padB=22,padT=52,pw=W-padR,ph=H-padT-padB;
 const s=Math.max(0,Math.floor(view.s)),e=Math.min(b.length,Math.ceil(view.e));
 const vis=b.slice(s,e);
 let lo=Math.min(...vis.map(x=>x.l)),hi=Math.max(...vis.map(x=>x.h));
 const pad=(hi-lo)*0.08||hi*0.01;lo-=pad;hi+=pad;
 const span=view.e-view.s,bw=pw/span;
 const X=i=>(i-view.s+0.5)*bw, Y=p=>padT+(hi-p)/(hi-lo)*ph;
 G={padT,ph,lo,hi,pw,bw,s0:view.s,t0:b[0].t,step:b.length>1?b[1].t-b[0].t:1,H,padB};
 ctx.font='12px Inter,sans-serif';ctx.textBaseline='middle';
 // grid + price axis
 const raw=(hi-lo)/5,mag=10**Math.floor(Math.log10(raw)),stepP=[1,2,2.5,5,10].map(m=>m*mag).find(v=>v>=raw);
 ctx.strokeStyle=col.line;ctx.lineWidth=1;ctx.fillStyle=col.mute;
 for(let p=Math.ceil(lo/stepP)*stepP;p<hi;p+=stepP){const y=Math.round(Y(p))+.5;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(pw,y);ctx.stroke();ctx.fillText(fmt(p,stepP<1?2:0),pw+6,y)}
 // time axis
 const ticks=Math.max(2,Math.floor(pw/90)),every=Math.max(1,Math.round(span/ticks));
 ctx.textAlign='center';
 for(let i=s;i<e;i++){if((i-s)%every)continue;const d=new Date(b[i].t);
  const txt=st.tf==='1D'?d.toLocaleDateString([], {month:'short',day:'numeric'}):(st.tf==='4H'?d.toLocaleDateString([], {month:'short',day:'numeric'})+' '+d.getHours()+'h':d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}));
  ctx.fillText(txt,X(i),H-padB/2)}
 ctx.textAlign='left';
 ctx.save();ctx.beginPath();ctx.rect(0,padT-40,pw,ph+40);ctx.clip();
 // candles
 const cw=Math.max(1,bw*0.65);
 ctx.lineWidth=Math.max(1,Math.min(2,bw*0.18));
 for(let i=s;i<e;i++){const k=b[i],x=X(i),up=k.c>=k.o;ctx.strokeStyle=ctx.fillStyle=up?col.up:col.dn;
  ctx.beginPath();ctx.moveTo(Math.round(x)+.5,Y(k.h));ctx.lineTo(Math.round(x)+.5,Y(k.l));ctx.stroke();
  const y1=Y(Math.max(k.o,k.c)),y2=Y(Math.min(k.o,k.c));ctx.fillRect(x-cw/2,y1,cw,Math.max(1,y2-y1))}
 ctx.lineWidth=1;
 // price lines
 const ln=[];
 a.levels.forEach(l=>{if((l.kind==='fib'&&st.layers.fib)||(l.kind!=='fib'&&st.layers.levels))ln.push(l)});
 if(st.layers.plan)a.plan_lines.forEach(l=>ln.push(l));
 const sc=(st.layers.scalp&&(st.tf==='1H'||st.tf==='15m'))?a.scalp:null;
 if(sc){(sc.levels||[]).forEach(l=>ln.push(l));
  for(const z of sc.zones||[]){const t=Math.min(z.from,z.to),u=Math.max(z.from,z.to);if(u<lo||t>hi)continue;
   const y1=Y(Math.min(u,hi)),y2=Y(Math.max(t,lo));ctx.globalAlpha=.16;ctx.fillStyle=z.side==='short'?col.dn:col.up;ctx.fillRect(0,y1,pw,Math.max(2,y2-y1));
   ctx.globalAlpha=1;ctx.font='11px Inter,sans-serif';ctx.textAlign='left';const zw=ctx.measureText(z.label).width+8,zy=(y1+y2)/2;ctx.fillStyle=col.bg;ctx.fillRect(pw-zw-4,zy-7,zw,14);ctx.fillStyle=z.side==='short'?col.dn:col.up;ctx.fillText(z.label,pw-zw,zy)}}
 const inside=ln.filter(l=>l.p>lo&&l.p<hi).sort((x,y)=>y.p-x.p);
 inside.forEach(l=>{const y=Math.round(Y(l.p))+.5;ctx.strokeStyle=col[l.kind]||col.mute;ctx.lineWidth=(l.kind==='inv'||l.kind==='stop')?2:1;
  ctx.setLineDash(l.kind==='fib'?[6,4]:(l.kind==='tp'||l.kind==='entry'||l.kind==='liq'||l.kind==='vp'?[2,3]:[]));ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(pw,y);ctx.stroke()});
 ctx.setLineDash([]);ctx.lineWidth=1;
 // wave zigzag + labels
 if(st.layers.waves){
  const pts=a.waves.map(w=>({w,i:barIndex(b,w.t)})).filter(p=>p.i>=0);
  ctx.strokeStyle=col.fib;ctx.lineWidth=1.5;ctx.setLineDash([5,4]);ctx.beginPath();
  pts.forEach((p,j)=>{const x=X(p.i),y=Y(p.w.p);j?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=1;
  ctx.textAlign='center';
  pts.forEach(p=>{const x=X(p.i),y=Y(p.w.p),upL=p.w.pos==='above',big=p.w.deg==='big';
   ctx.font=(big?'600 15px':p.w.deg==='mid'?'600 13px':'12px')+' "Space Grotesk",Inter,sans-serif';
   ctx.fillStyle=p.w.deg==='small'?col.mute:col.ink;
   const ty=upL?y-12:y+12;ctx.fillText(p.w.label,x,ty);
   ctx.font='11px Inter,sans-serif';ctx.fillStyle=col.mute;ctx.fillText(fmt(p.w.p,dp),x,upL?ty-14:ty+14)});
  ctx.textAlign='left';
  // projected path: dashed from the last counted wave into the future, with zone boxes
  const pr=a.projection||[];
  if(pr.length&&pts.length){
   for(const z of a.proj_zones||[]){const x1=X(xi(b,z.t1)-0.5),x2=X(xi(b,z.t2)-0.5),t=Math.min(z.from,z.to),u=Math.max(z.from,z.to);
    if(u<lo||t>hi)continue;const y1=Y(Math.min(u,hi)),y2=Y(Math.max(t,lo));
    ctx.globalAlpha=.14;ctx.fillStyle=col.fib;ctx.fillRect(x1,y1,Math.max(2,x2-x1),Math.max(2,y2-y1));ctx.globalAlpha=1;
    ctx.strokeStyle=col.fib;ctx.setLineDash([3,3]);ctx.strokeRect(x1,y1,Math.max(2,x2-x1),Math.max(2,y2-y1));ctx.setLineDash([]);
    ctx.font='11px Inter,sans-serif';ctx.fillStyle=col.fib;ctx.textAlign='left';const zl=ctx.measureText(z.label).width;ctx.fillText(z.label,Math.max(4,Math.min(pw-zl-4,x1+4)),y2+12)}
   const last=pts[pts.length-1];let px=X(last.i),py=Y(last.w.p);
   ctx.strokeStyle=col.acc;ctx.lineWidth=2;ctx.setLineDash([7,5]);ctx.beginPath();ctx.moveTo(px,py);
   const pp=pr.map(q=>({q,x:X(xi(b,q.t)-0.5),y:Y(q.p)}));
   pp.forEach(o=>ctx.lineTo(o.x,o.y));ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=1;
   ctx.textAlign='center';
   pp.forEach(o=>{const up=o.q.pos!=='below',t2=o.q.text||fmt(o.q.p,dp);ctx.font='11px Inter,sans-serif';
    const half=ctx.measureText(t2).width/2+4,cx=Math.max(half,Math.min(pw-half,o.x));
    ctx.beginPath();ctx.fillStyle=col.acc;ctx.arc(o.x,o.y,3.5,0,7);ctx.fill();
    ctx.font='600 13px "Space Grotesk",Inter,sans-serif';const ty=up?o.y-12:o.y+12;ctx.fillText(o.q.label,o.x,ty);
    ctx.font='11px Inter,sans-serif';ctx.fillStyle=col.bg;ctx.fillRect(cx-half,(up?ty-14:ty+14)-7,half*2,14);ctx.fillStyle=col.acc;ctx.fillText(t2,cx,up?ty-14:ty+14)});
   ctx.textAlign='left';
  }
 }
 // line titles (left of axis)
 ctx.font='11px Inter,sans-serif';
 let lastY=-99;
 const tags=inside.map(l=>({l,y:Y(l.p)}));
 tags.forEach(t=>{if(t.y-lastY<13)t.y=lastY+13;lastY=t.y});
 tags.forEach(t=>{const c=col[t.l.kind]||col.mute,txt=t.l.label,w=ctx.measureText(txt).width+8;
  ctx.fillStyle=col.bg;ctx.globalAlpha=.8;ctx.fillRect(2,t.y-7,w,14);ctx.globalAlpha=1;ctx.fillStyle=c;ctx.fillText(txt,6,t.y)});
 ctx.restore();
 // axis tags
 tags.forEach(t=>{const c=col[t.l.kind]||col.mute;ctx.fillStyle=c;ctx.fillRect(pw+1,t.y-8,padR-2,16);ctx.fillStyle='#fff';ctx.font='600 11px Inter,sans-serif';ctx.fillText(fmt(t.l.p,dp),pw+5,t.y)});
 const last=b[b.length-1];
 if(last.c>lo&&last.c<hi){const y=Y(last.c);ctx.fillStyle=last.c>=last.o?col.up:col.dn;ctx.fillRect(pw+1,y-9,padR-2,18);ctx.fillStyle='#fff';ctx.font='600 12px Inter,sans-serif';ctx.fillText(fmt(last.c,dp),pw+5,y)}
 // off-chart levels
 const above=ln.filter(l=>l.p>=hi).sort((x,y)=>x.p-y.p)[0],below=ln.filter(l=>l.p<=lo).sort((x,y)=>y.p-x.p)[0];
 ctx.font='12px Inter,sans-serif';ctx.fillStyle=col.mute;ctx.textAlign='right';
 if(above)ctx.fillText('↑ '+above.label+' '+fmt(above.p,dp),pw-6,padT-14);
 if(below)ctx.fillText('↓ '+below.label+' '+fmt(below.p,dp),pw-6,H-padB-8);
 ctx.textAlign='left';
 // your drawings (saved in this browser)
 const Xt=t=>((t-b[0].t)/G.step-view.s+0.5)*bw;
 ctx.save();ctx.beginPath();ctx.rect(0,padT-40,pw,ph+40);ctx.clip();
 ctx.strokeStyle=col.ink;ctx.lineWidth=1.5;
 for(const d of loadD()){ctx.beginPath();if(d.type==='h'){const y=Y(d.p);ctx.moveTo(0,y);ctx.lineTo(pw,y)}else{ctx.moveTo(Xt(d.t1),Y(d.p1));ctx.lineTo(Xt(d.t2),Y(d.p2))}ctx.stroke()}
 if(anchor){ctx.fillStyle=col.ink;ctx.beginPath();ctx.arc(Xt(anchor.t),Y(anchor.p),4,0,7);ctx.fill()}
 ctx.restore();ctx.lineWidth=1;
 for(const d of loadD())if(d.type==='h'&&d.p>lo&&d.p<hi){const y=Y(d.p);ctx.fillStyle=col.ink;ctx.fillRect(pw+1,y-8,padR-2,16);ctx.fillStyle=col.bg;ctx.font='600 11px Inter,sans-serif';ctx.fillText(fmt(d.p,dp),pw+5,y)}
 // crosshair
 if(hoverY>padT-40&&hoverY<H-padB&&hover>=s&&hover<e){const pc=hi-(hoverY-padT)/ph*(hi-lo);
  ctx.strokeStyle=col.mute;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(0,hoverY);ctx.lineTo(pw,hoverY);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=col.ink;ctx.fillRect(pw+1,hoverY-9,padR-2,18);ctx.fillStyle=col.bg;ctx.font='600 12px Inter,sans-serif';ctx.fillText(fmt(pc,dp),pw+5,hoverY)}
 // hover read-out
 const hi2=hover>=s&&hover<e?hover:b.length-1,k=b[hi2];
 if(hover>=s&&hover<e){ctx.strokeStyle=col.mute;ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(X(hover),padT-40);ctx.lineTo(X(hover),H-padB);ctx.stroke();ctx.setLineDash([])}
 ctx.font='12px Inter,sans-serif';ctx.fillStyle=col.ink;
 ctx.fillText(`${when(k.t)}  O ${fmt(k.o,dp)} H ${fmt(k.h,dp)} L ${fmt(k.l,dp)} C ${fmt(k.c,dp)}`,8,W<520?padT-30:14);
 $('px').textContent=fmt(last.c,dp);
}

// panning, zoom and tap read-out
let drag=null;const ptrs=new Map();let pinch=null;
cv.addEventListener('pointerdown',e=>{ptrs.set(e.pointerId,e.clientX);try{cv.setPointerCapture(e.pointerId)}catch(_){}
 if(ptrs.size===2){const xs=[...ptrs.values()];pinch={d:Math.abs(xs[0]-xs[1])||1,v:{...view}};drag=null}
 else drag={x:e.clientX,v:{...view},moved:false}});
cv.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId)||!pinch)return;ptrs.set(e.pointerId,e.clientX);
 const xs=[...ptrs.values()],d=Math.abs(xs[0]-xs[1])||1,n=bars(st.sym,st.tf).length,c=(pinch.v.s+pinch.v.e)/2;
 let w=(pinch.v.e-pinch.v.s)*pinch.d/d;w=Math.max(15,Math.min(n*1.7,w));view={s:c-w/2,e:c+w/2};draw()});
const lift=e=>{ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null};
cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);
cv.addEventListener('pointermove',e=>{
 if(pinch)return;
 const b=bars(st.sym,st.tf),r=cv.getBoundingClientRect(),padR=r.width<500?66:80,bw=(r.width-padR)/(view.e-view.s);
 if(drag){const dx=e.clientX-drag.x;if(Math.abs(dx)>4)drag.moved=true;const sh=dx/bw;
  const w=drag.v.e-drag.v.s;let s=drag.v.s-sh;s=Math.max(-w*0.5,Math.min(b.length-w*0.5,s));view={s,e:s+w}}
 hover=Math.floor(view.s+(e.clientX-r.left)/bw);hoverY=e.clientY-r.top;draw();
});
cv.addEventListener('pointerup',e=>{const tap=drag&&!drag.moved;drag=null;
 const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
 if(G){hover=Math.floor(G.s0+x/G.bw);hoverY=y}
 if(tap&&mode&&G&&x<G.pw&&y>G.padT-40&&y<G.H-G.padB){
  const p=+(G.hi-(y-G.padT)/G.ph*(G.hi-G.lo)).toFixed(A.assets[st.sym].dp),t=G.t0+(G.s0+x/G.bw-0.5)*G.step,d=loadD();
  if(mode==='h'){d.push({type:'h',p});saveD(d)}
  else if(!anchor){anchor={t,p}}
  else{d.push({type:'t',t1:anchor.t,p1:anchor.p,t2:t,p2:p});saveD(d);anchor=null}
 }
 draw()});
cv.addEventListener('pointerleave',e=>{if(!drag&&e.pointerType==='mouse'){hover=-1;hoverY=-1;draw()}});
function setMode(m){mode=mode===m?null:m;anchor=null;
 for(const[id,v]of[['dh','h'],['dt','t']])$(id).setAttribute('aria-pressed',String(mode===v));draw()}
$('dh').addEventListener('click',()=>setMode('h'));$('dt').addEventListener('click',()=>setMode('t'));
$('dundo').addEventListener('click',()=>{const d=loadD();d.pop();saveD(d);anchor=null;draw()});
function zoom(f){const b=bars(st.sym,st.tf),c=(view.s+view.e)/2;let w=(view.e-view.s)*f;w=Math.max(15,Math.min(b.length*1.7,w));view={s:c-w/2,e:c+w/2};
 draw()}
$('zin').addEventListener('click',()=>zoom(0.7));$('zout').addEventListener('click',()=>zoom(1.4));
$('zfit').addEventListener('click',()=>{view=null;draw()});
cv.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.15:0.87)},{passive:false});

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
 const sc=a.scalp;
 $('scalp').innerHTML=sc?sc.plan.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join(''):'<tr><td>No scalp levels yet.</td></tr>';
 $('slv').innerHTML=sc?[...sc.levels].sort((x,y)=>y.p-x.p).map(l=>`<span class="dot" style="background:var(--${l.kind==='liq'?'liq':'vp'})"></span><span>${esc(l.label)}</span><span class="num">${esc(fmt(l.p,a.dp))}</span>`).join(''):'';
 $('smeth').textContent=(sc&&sc.asof?'Scalp levels as of '+when(sc.asof)+'. ':'')+(A.scalpMethod||'');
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
  const had=bars(sym,tf).length;
  live[sym+tf]=j.data.map(k=>({t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4]}));
  liveOK=true;setFeed(true);
  if(sym===st.sym&&tf===st.tf){const d=live[sym+tf].length-had;if(view&&d){view.s+=d;view.e+=d}draw()}
 }catch(e){liveOK=false;if(!ws||ws.readyState!==1)setFeed(false)}
}
function mergeBar(sym,tf,k){
 const key=sym+tf;if(!live[key])live[key]=bars(sym,tf).map(x=>({...x}));
 const arr=live[key],b={t:+k[0],o:+k[1],h:+k[2],l:+k[3],c:+k[4]},last=arr[arr.length-1];
 if(!last||b.t>last.t){arr.push(b);if(view&&sym===st.sym&&tf===st.tf&&view.e>=arr.length-2){view.s++;view.e++}}
 else if(b.t===last.t)arr[arr.length-1]=b;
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
  m.data.forEach(k=>mergeBar(sym,tf,k));setFeed(true);
  if(sym===st.sym&&tf===st.tf)draw();
 };
 ws.onclose=()=>{clearInterval(wsPing);wsSub=null;setTimeout(openWS,5000)};
 ws.onerror=()=>{try{ws.close()}catch(e){}};
}
const reset=()=>{view=null;hover=-1;hoverY=-1;anchor=null};
$('sym').addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.v;if(!v)return;st.sym=v;save();reset();renderText();draw();pull();subscribe()});
$('tf').addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.v;if(!v)return;st.tf=v;save();reset();renderText();draw();pull();subscribe()});
$('layers').addEventListener('click',e=>{const l=e.target.dataset&&e.target.dataset.l;if(!l)return;st.layers[l]=!st.layers[l];save();renderText();draw()});
addEventListener('keydown',e=>{const tfs=['1D','4H','1H','15m'];if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
 const i=tfs.indexOf(st.tf)+(e.key==='ArrowRight'?1:-1);if(tfs[i]){st.tf=tfs[i];save();reset();renderText();draw();pull();subscribe()}});
const re=()=>{colours();draw()};
new MutationObserver(re).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',re)}catch(e){}
const ro=new ResizeObserver(()=>draw());ro.observe($('chart'));

async function boot(){
 try{
  const [a,c]=await Promise.all([fetch('analysis.json',{cache:'no-store'}).then(r=>r.json()),fetch('candles.json',{cache:'no-store'}).then(r=>r.json())]);
  A=a;C=c;
 }catch(e){$('headline').textContent='Could not load the analysis files.';return}
 if(!A.assets[st.sym]||!C[st.sym])st.sym=Object.keys(A.assets).find(k=>C[k]);if(!['1D','4H','1H','15m'].includes(st.tf))st.tf='4H';
 colours();renderText();draw();pull();setInterval(pull,15000);if(location.hostname.indexOf('claude')<0)openWS();
 $('foot').innerHTML='Candles: Bitget USDT-M perpetuals, read '+esc(when(C.fetched))+'. Drag to scroll, pinch or use + and − to zoom, tap for the crosshair. Line and Trend draw on the chart and stay saved on this device. Probabilities, not certainty; not financial advice. Live charts: <a href="https://www.bitget.com/futures/usdt/BTCUSDT">Bitget</a> · <a href="https://www.tradingview.com/chart/?symbol=BITGET:BTCUSDT.P">TradingView</a>.';
}
boot();
}
