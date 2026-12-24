// Trades tab: paper trades taken from the map's published setups (trades.json). Read-only view.
{
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let T=null,C=null,A=null,loaded=false,liveM={},timer=null;
const sameHost=location.hostname.indexOf('claude')>=0;
async function getJ(u){const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),8000);try{const r=await fetch(u,{signal:ac.signal});if(!r.ok)throw 0;return await r.json()}finally{clearTimeout(tm)}}
// Live mark for open trades: Bitget ticker, OKX perpetual ticker if Bitget is unreachable.
async function liveMarks(){
 if(sameHost||!T||$('tradesview').hidden)return;
 const coins=[...new Set(T.trades.filter(t=>t.status==='open').map(t=>t.coin))];let got=false;
 for(const c of coins){let p=null,src='Bitget';
  try{const j=await getJ(`https://api.bitget.com/api/v2/mix/market/ticker?symbol=${c}&productType=USDT-FUTURES`);p=+(j.data&&j.data[0]&&j.data[0].lastPr)}catch(e){}
  if(!p){src='OKX';try{const j=await getJ(`https://www.okx.com/api/v5/market/ticker?instId=${c.replace(/USDT$/,'-USDT-SWAP')}`);p=+(j.data&&j.data[0]&&j.data[0].last)}catch(e){}}
  if(p){liveM[c]={p,t:new Date().toISOString().slice(0,16)+'Z',live:src};got=true}}
 if(got)render();
}
const DP={BTCUSDT:1,ETHUSDT:2,SOLUSDT:3,XRPUSDT:4,XAUUSDT:2};
const name=c=>c.replace('USDT','').replace('XAU','Gold');
const num=(v,dp)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:dp,maximumFractionDigits:dp});
const px=(c,v)=>v==null?'–':num(v,A&&A.assets&&A.assets[c]&&A.assets[c].dp!=null?A.assets[c].dp:(DP[c]??2));
const usd=v=>(v>0?'+':v<0?'−':'')+num(Math.abs(v),2);
const cls=v=>v>0.005?'up':v<-0.005?'dn':'mut';
const R=v=>(v>0?'+':v<0?'−':'')+num(Math.abs(v),2)+'R';
const ms=s=>{s=String(s);return Date.parse(/T\d\d:\d\dZ$/.test(s)?s.replace('Z',':00Z'):s)};
const t2=s=>{if(!s)return'–';const d=new Date(ms(s));return d.toLocaleString('en-US',{timeZone:'UTC',month:'short',day:'numeric'})+' '+d.toISOString().slice(11,16)+' UTC'};

// Same formulas as tools/trades.py: R before fees, dollars after 0.06% fees each side.
function stats(t,mark){
 if(t.status!=='open'&&t.status!=='closed')return null;
 const a=T.account,sg=t.side==='long'?1:-1,e=t.entry,q=t.qty,fee=a.fee_side,risk=Math.abs(e-(t.stop0??t.stop));
 const fills=t.fills||[];const done=fills.reduce((s,f)=>s+f.frac,0);
 const real=fills.reduce((s,f)=>s+q*f.frac*((f.p-e)*sg-f.p*fee),0)-q*done*e*fee;
 const rR=fills.reduce((s,f)=>s+f.frac*(f.p-e)*sg,0)/risk;
 const rem=Math.max(0,1-done);let unr=0,uR=0;
 if(rem>1e-9&&mark!=null){unr=q*rem*((mark-e)*sg-e*fee-mark*fee);uR=rem*(mark-e)*sg/risk}
 return{real,unr,rR,uR,rem};
}
function marks(){
 const m=Object.assign({},T.marks||{});
 if(C){const f=ms(C.fetched);for(const k of Object.keys(C)){const d=C[k]&&C[k]['15m'];if(!d||!d.c||!d.c.length)continue;
  const i=d.c.length-1,t=Math.min(d.t0+i*d.step+d.step,f);if(!m[k]||ms(m[k].t)<=t)m[k]={p:d.c[i][3],t:new Date(t).toISOString().slice(0,16)+'Z'}}}
 for(const k of Object.keys(liveM))m[k]=liveM[k];
 return m;
}
function tps(t){return t.targets.map((p,i)=>{const f=(t.fills||[]).find(x=>x.why==='TP'+(i+1));
 return `<span class="${f?'hit':''}" title="${f?'Hit '+esc(t2(f.t)):''}">TP${i+1} ${px(t.coin,p)}</span>`}).join('<br>')}
function sl(t){const mv=(t.stop_moves||[]);return px(t.coin,t.stop)+(mv.length?`<small>from ${px(t.coin,t.stop0??mv[0].from)}</small>`:'')}
function side(t){return `<span class="pill ${t.side==='long'?'up':'dn'}">${t.side==='long'?'Long':'Short'}</span>`}

function render(){
 if(!T)return;const M=marks(),a=T.account;
 let real=0,unr=0,rR=0,closed=0,wins=0,taken=0,mtd=0,openN=0;
 const now=new Date(),mo=now.getUTCFullYear()+'-'+String(now.getUTCMonth()+1).padStart(2,'0');
 const rows=T.trades.map(t=>({t,s:stats(t,M[t.coin]&&M[t.coin].p)}));
 for(const {t,s} of rows){if(!s)continue;taken++;real+=s.real;unr+=s.unr;rR+=s.rR;
  if(t.status==='open')openN++;
  if(t.status==='closed'){closed++;if(s.real>0)wins++}
 }
 // Month-to-date: realized dollars from fills in this month (entry fee counted with the fills).
 for(const {t,s} of rows){if(!s)continue;const fee=a.fee_side,sg=t.side==='long'?1:-1;
  for(const f of t.fills||[])if(String(f.t).slice(0,7)===mo)mtd+=t.qty*f.frac*((f.p-t.entry)*sg-f.p*fee-t.entry*fee)}
 const bal=a.start+real,eq=bal+unr,monthName=now.toLocaleString('en-US',{month:'long',timeZone:'UTC'});
 const k=(l,v,c,sub)=>`<div><span>${l}</span><b class="${c||''}">${v}</b>${sub?`<span>${sub}</span>`:''}</div>`;
 $('tr-keys').innerHTML=
  k('Balance (realized)',num(bal,2),'','Started at '+num(a.start,0)+' on '+esc(a.opened))+
  k('Equity (with open)',num(eq,2),cls(eq-a.start),usd(eq-a.start)+' total')+
  k('Realized P&L',usd(real),cls(real),R(rR)+' closed')+
  k('Unrealized P&L',usd(unr),cls(unr),openN+' open')+
  k('Trades',String(taken),'',closed+' closed, '+(closed?Math.round(100*wins/closed)+'% won':'no wins yet'))+
  k(monthName+' to date',usd(mtd),cls(mtd),'Month-end total: '+usd(mtd+unr)+' with open trades at today\u2019s mark');
 const mk=Object.entries(M).filter(([c])=>T.trades.some(t=>t.coin===c&&(t.status==='open'))).map(([c,m])=>name(c)+' '+px(c,m.p)).join(', ');
 const isLive=Object.keys(liveM).length>0;
 $('tr-asof').textContent='Trade log updated '+t2(T.asof)+'. Open trades are marked '+(isLive?'live, every 15 seconds':'at the last 15m close')+(mk?' ('+mk+')':'')+'. P\u0026L in USDT after fees.';

 const H=(cols)=>'<tr>'+cols.map(c=>`<th class="${c[1]||''}">${c[0]}</th>`).join('')+'</tr>';
 // Open
 const op=rows.filter(r=>r.t.status==='open');
 $('tr-open').innerHTML=op.length?H([['#'],['Coin'],['Setup'],['Entry'],['SL','n'],['TP','n'],['Size','n'],['Mark','n'],['Unrealized','n'],['Realized','n']])+op.map(({t,s})=>`<tr>
  <td>${esc(t.id)}</td><td>${esc(name(t.coin))} ${side(t)}</td><td class="wrapc">${esc(t.setup)}<small>${esc(t.trigger.text)}${t.close_rule?'. Out on '+esc(t.close_rule.text):''}</small></td>
  <td>${px(t.coin,t.entry)}<small>${t2(t.entry_t)}</small></td><td class="n">${sl(t)}</td><td class="n">${tps(t)}</td>
  <td class="n">${num(t.qty,t.qty<1?4:3)}<small>${Math.round(s.rem*100)}% open</small></td>
  <td class="n">${M[t.coin]?px(t.coin,M[t.coin].p):'–'}</td>
  <td class="n ${cls(s.unr)}">${usd(s.unr)}<small>${R(s.uR)}</small></td>
  <td class="n ${cls(s.real)}">${usd(s.real)}<small>${(t.fills||[]).map(f=>esc(f.why)+' '+px(t.coin,f.p)).join(', ')||'none yet'}</small></td></tr>`).join(''):'<tr><td class="mut">No open trades.</td></tr>';
 // Pending
 const pe=T.trades.filter(t=>t.status==='pending');
 $('tr-pend').innerHTML=pe.length?H([['#'],['Coin'],['Setup'],['Trigger'],['SL','n'],['TP','n'],['Published']])+pe.map(t=>`<tr>
  <td>${esc(t.id)}</td><td>${esc(name(t.coin))} ${side(t)}</td><td class="wrapc">${esc(t.setup)}</td><td class="wrapc">${esc(t.trigger.text)}</td>
  <td class="n">${px(t.coin,t.stop)}</td><td class="n">${tps(t)}</td><td>${t2(t.published)}</td></tr>`).join(''):'<tr><td class="mut">No setups waiting.</td></tr>';
 // Closed, newest first
 const cl=rows.filter(r=>r.t.status==='closed').sort((x,y)=>ms(y.t.exit_t)-ms(x.t.exit_t));
 $('tr-closed').innerHTML=cl.length?H([['#'],['Coin'],['Setup'],['Entry'],['SL','n'],['TP','n'],['Exit'],['Reason'],['Result','n'],['Realized','n'],['Unrealized','n']])+cl.map(({t,s})=>{
  const ex=t.fills.map(f=>px(t.coin,f.p)+(t.fills.length>1?` (${Math.round(f.frac*100)}%)`:'')).join('<br>');
  return `<tr><td>${esc(t.id)}</td><td>${esc(name(t.coin))} ${side(t)}</td><td class="wrapc">${esc(t.setup)}</td>
  <td>${px(t.coin,t.entry)}<small>${t2(t.entry_t)}</small></td><td class="n">${sl(t)}</td><td class="n">${tps(t)}</td>
  <td>${ex}<small>${t2(t.exit_t)}</small></td><td class="wrapc">${t.fills.map(f=>f.why==='stop'?'Stop hit':/^TP\d$/.test(f.why)?f.why+' hit':esc(f.why)).join('; ')}</td>
  <td class="n ${cls(s.rR)}">${R(s.rR)}</td><td class="n ${cls(s.real)}">${usd(s.real)}</td><td class="n mut">0.00</td></tr>`}).join(''):'<tr><td class="mut">No closed trades yet.</td></tr>';
 const cx=T.trades.filter(t=>t.status==='cancelled');
 $('tr-cancel').innerHTML=cx.length?'Cancelled before a trigger: '+cx.map(t=>`${esc(t.id)} ${esc(name(t.coin))} ${esc(t.setup)} (${esc(t.cancel_why||'')})`).join('; ')+'.':'';
 $('tr-rules').innerHTML=(T.rules||[]).map(r=>`<li>${esc(r)}</li>`).join('');
 $('tr-assume').innerHTML=(T.assumptions||[]).map(r=>`<li>${esc(r)}</li>`).join('');
}
async function load(){
 if(loaded)return;loaded=true;
 try{
  const [t,c,a]=await Promise.all(['trades.json','candles.json','analysis.json'].map(u=>fetch(u,{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)));
  T=t;C=c;A=a;
  if(!T){$('tr-asof').textContent='No trade log yet.';return}
  render();liveMarks();
 }catch(e){$('tr-asof').textContent='Could not load the trade log.';loaded=false}
}
function show(v){
 const tr=v==='trades';$('mapview').hidden=tr;$('tradesview').hidden=!tr;
 for(const b of document.querySelectorAll('#view button')){const on=b.dataset.view===v;b.setAttribute('aria-pressed',on);b.setAttribute('aria-selected',on)}
 if(tr){load().then(liveMarks);clearInterval(timer);if(!sameHost)timer=setInterval(liveMarks,15000)}else clearInterval(timer);
}
$('view').addEventListener('click',e=>{const v=e.target.dataset&&e.target.dataset.view;if(v)show(v)});
show(location.hash==='#trades'?'trades':'map');
}
