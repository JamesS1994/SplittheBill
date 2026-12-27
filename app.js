{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const COL=['#ffc531','#7cc7ff','#c3a8ff','#6fdcc0','#ff9f6b','#ffa3d1','#c6e25b','#d9bda4'];
const STEPS=['People','Bill','Share','Totals'],KEY='splitthebill';
const fresh=()=>({step:0,people:[{id:'me',name:'Me',c:0}],lines:[],place:'',cur:'£',adj:0,tip:{mode:'pct',pct:0},billTip:0,printed:0,payer:'me',sample:false,n:1});
const APP='1.1.1'; /* keep in step with VERSION in sw.js */
const KEYM='splitthebill-reader',KEYK='splitthebill-key';
const get=k=>{try{return localStorage.getItem(k)||''}catch{return''}},put=(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch{}};
const mode=()=>get(KEYM)||'phone';
let S=fresh(),busy=null,msg='',thumbs=[],undo=null,tt,setOpen=false;
try{const o=JSON.parse(localStorage.getItem(KEY));if(o?.people)S={...S,...o}}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const uid=()=>'x'+(++S.n);
const money=p=>(p<0?'−':'')+S.cur+(Math.abs(p)/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
const pence=v=>{const n=parseFloat(String(v).replace(/[^\d.\-]/g,''));return isFinite(n)?Math.round(n*100):0};
const sum=a=>a.reduce((x,y)=>x+y,0);
/* share whole pence by weight; every penny lands somewhere */
function split(total,w,seed=0){
  const W=sum(w);if(!W)return w.map(()=>0);
  const sg=total<0?-1:1,t=Math.abs(total),raw=w.map(x=>t*x/W),out=raw.map(x=>Math.floor(x+1e-9));
  let r=t-sum(out);const n=w.length;
  const ord=w.map((x,i)=>i).filter(i=>w[i]>0).sort((a,b)=>{const d=(raw[b]-out[b])-(raw[a]-out[a]);return Math.abs(d)>1e-6?d:((a-seed%n+n)%n)-((b-seed%n+n)%n)});
  for(let i=0;r>0;i++,r--)out[ord[i%ord.length]]++;
  return out.map(x=>x*sg)}
const isShared=l=>l.shared||l.qty===1;
const used=l=>sum(Object.values(l.a));
const rest=l=>isShared(l)?(used(l)?0:l.qty):l.qty-used(l);
function calc(){
  const P=S.people,per=P.map(p=>({p,items:[],sub:0,adj:0,tip:0,total:0}));let un=0;
  S.lines.forEach((l,k)=>{const w=[...P.map(p=>l.a[p.id]||0),rest(l)],s=split(l.total,w,k);un+=s[P.length];
    P.forEach((p,i)=>{if(w[i]){per[i].items.push({l,n:w[i],amt:s[i],of:used(l)});per[i].sub+=s[i]}})});
  const items=sum(S.lines.map(l=>l.total)),W=[...per.map(x=>x.sub),un],adj=split(S.adj,W);
  const tip=S.tip.mode==='bill'?S.billTip:Math.round((items+S.adj)*S.tip.pct/100),ts=split(tip,W);
  per.forEach((x,i)=>{x.adj=adj[i];x.tip=ts[i];x.total=x.sub+x.adj+x.tip});
  const total=items?items+S.adj+tip:0;
  return{per,items,tip,total,un,left:sum(S.lines.map(rest))}}
const av=p=>`<span class="av" style="--c:${COL[p.c%8]}">${esc((p.name.trim()[0]||'?').toUpperCase())}</span>`;
const nm=p=>p.name.trim()||'No name';
const pctName=()=>S.tip.mode==='bill'?'Service on bill':`Gratuity ${S.tip.pct}%`;

const V=[
()=>`<section class="slip"><h1>Who’s splitting?</h1><p class="soft">Add everyone at the table. Names stay on this device for next time.</p>
<div class="big">${S.people.map(p=>`<div class="person row">${av(p)}<input id="n-${p.id}" data-name="${p.id}" value="${esc(p.name)}" aria-label="Name" maxlength="24" autocomplete="off">${S.people.length>1?`<button class="quiet" id="rm-${p.id}" data-do="rmperson" data-id="${p.id}" aria-label="Remove ${esc(nm(p))}">Remove</button>`:''}</div>`).join('')}</div>
<form id="addp" class="row" style="margin-top:12px"><input id="newname" placeholder="Add a name" aria-label="Add a name" maxlength="24" autocomplete="off" enterkeyhint="done"><button id="addbtn" class="pri">Add</button></form></section>
${S.lines.length?'':`<section class="slip"><h2>Just having a look?</h2><p class="soft" style="margin-top:4px">Load a made-up dinner for four and try the sharing.</p><button id="sample" data-do="sample">Try a sample bill</button></section>`}`,
()=>`<section class="slip"><h1>${S.lines.length?'Check the bill':'Snap the bill'}</h1><p class="soft">${S.lines.length?'Fix anything that was misread. A long bill can take more than one photo.':'Lay it flat in good light with every line in shot. The app fills in the items, quantities and prices.'}</p>
<div class="thumbs" ${thumbs.length?'':'hidden'}>${thumbs.map(u=>`<img src="${u}" alt="Photo of the bill">`).join('')}</div>
${busy?`<div role="status"><strong>Reading the bill</strong> <span id="prog"></span><div class="reading"></div><p class="soft sm">${mode()==='claude'?'Claude is reading it. This can take a minute.':'The first time takes longer, while the reader downloads.'}</p><button id="stop" data-do="stop">Stop</button></div>`:
`<div class="photo"><label class="btn ${S.lines.length?'':'pri'}" ${S.lines.length?'style="grid-column:auto;min-height:44px"':''}>${S.lines.length?'Add photo':'Take a photo'}<input type="file" id="cam" accept="image/jpeg,image/png,image/webp" capture="environment"></label><label class="btn">Choose photos<input type="file" id="lib" accept="image/jpeg,image/png,image/webp" multiple></label>${S.lines.length?'':'<button id="manual" data-do="addline">Type it in</button>'}</div>`}
${msg?`<div class="note" role="alert">${esc(msg)}</div>`:''}
${S.lines.length?`<label class="sm soft">Where you ate<input id="place" value="${esc(S.place)}" placeholder="Optional" maxlength="60"></label>
<div class="edit cols" style="margin-top:16px"><span>Qty</span><span style="text-align:left">Item</span><span>Line total</span><span></span></div>
${S.lines.map(l=>`<div class="edit"><input id="q-${l.id}" data-f="qty" data-id="${l.id}" inputmode="numeric" value="${l.qty}" aria-label="Quantity"><input id="i-${l.id}" data-f="name" data-id="${l.id}" value="${esc(l.name)}" aria-label="Item" placeholder="Item"><input id="t-${l.id}" data-f="total" data-id="${l.id}" inputmode="decimal" value="${l.total?(l.total/100).toFixed(2):''}" placeholder="0.00" aria-label="Line total"><button id="d-${l.id}" data-do="rmline" data-id="${l.id}" aria-label="Delete ${esc(l.name||'line')}">×</button></div>`).join('')}
<button id="addline" data-do="addline">Add a line</button>
<div class="row" style="margin-top:16px"><label class="grow" for="adj">Discount or extra charge<br><span class="soft sm">Use a minus for money off. Shared in proportion.</span></label><input id="adj" style="width:100px;text-align:right" value="${S.adj?(S.adj/100).toFixed(2):''}" placeholder="0.00"></div>
<div id="check"></div>`:''}
<details class="set" ${setOpen?'open':''}><summary id="setsum">Photo reading: ${mode()==='claude'?'Claude':'on this phone'}</summary>
<div class="seg"><button id="mp" data-do="mode" data-v="phone" aria-pressed="${mode()!=='claude'}">On this phone</button><button id="mc" data-do="mode" data-v="claude" aria-pressed="${mode()==='claude'}">Claude</button></div>
${mode()==='claude'?`<p class="sm soft">Copes better with creased, faded or handwritten bills. Photos go to Anthropic, and each one costs a few pence on your own API account. The key is saved only on this device.</p><label class="sm">Anthropic API key<input id="apikey" type="password" value="${esc(get(KEYK))}" placeholder="sk-ant-..." autocomplete="off" spellcheck="false"></label>`:'<p class="sm soft">Free and private: the photo never leaves your phone. Works best on clear printed bills, so check the lines afterwards.</p>'}</details></section>`,
()=>S.lines.length?`<section class="slip"><h1>Who had what?</h1><p class="soft">Tap a name to add one. For a single item, tap everyone who shared it.</p>
${S.people.length<2?'<div class="note">Only one person so far. Add the others under People.</div>':''}
${S.lines.map(l=>{const sh=isShared(l),r=rest(l),c=used(l);
const st=r?`<span class="left">${l.qty===1?'Not assigned':r+' of '+l.qty+' left'}</span>`:sh&&c>1?`Shared by ${c}, about ${money(Math.round(l.total/c))} each`:l.qty>1&&!sh?`${money(Math.round(l.total/l.qty))} each`:'';
return`<div class="item"><div class="row"><strong class="grow">${l.qty>1?l.qty+' × ':''}${esc(l.name||'Item')}</strong><span class="num">${money(l.total)}</span></div><div class="sm soft">${st||'&nbsp;'}</div>
<div class="chips">${S.people.map(p=>{const n=l.a[p.id]||0;return`<div class="chip ${n?'on':''}" style="--c:${COL[p.c%8]}">${n&&!sh?`<button class="less" id="m-${l.id}-${p.id}" data-do="less" data-id="${l.id}" data-p="${p.id}" aria-label="One fewer for ${esc(nm(p))}">−</button>`:''}<button id="c-${l.id}-${p.id}" data-do="${sh?'toggle':'more'}" data-id="${l.id}" data-p="${p.id}" ${sh?`aria-pressed="${!!n}"`:`aria-label="${esc(nm(p))} has ${n}, add one"`} ${!sh&&!r?'disabled style="opacity:1"':''}>${n&&!sh?`<span class="av">${n}</span>`:av(p)}${esc(nm(p))}</button></div>`}).join('')}</div>
<div class="tools">${S.people.length>1?`<button class="quiet sm" id="e-${l.id}" data-do="everyone" data-id="${l.id}">Share between everyone</button>`:''}${l.qty>1&&sh?`<button class="quiet sm" id="u-${l.id}" data-do="units" data-id="${l.id}">Count each person’s</button>`:''}${c?`<button class="quiet sm" id="x-${l.id}" data-do="clear" data-id="${l.id}">Clear</button>`:''}</div></div>`}).join('')}</section>`
:`<section class="slip"><h1>No bill yet</h1><p class="soft">Take a photo or type the lines in, then share them out here.</p><button class="pri" id="gobill" data-go="1">Add the bill</button></section>`,
()=>{const c=calc(),pr=[0,10,12.5,15],custom=S.tip.mode==='pct'&&!pr.includes(S.tip.pct);
return`<section class="slip"><h1>Who owes what</h1>
${c.left?`<div class="note">${money(c.un)} of items isn’t assigned to anyone yet. <button id="goshare" data-go="2" class="quiet" style="color:inherit">Finish sharing</button></div>`:''}
<h2 style="margin-top:16px">Gratuity for everyone</h2>
<div class="seg">${S.billTip?`<button id="tb" data-do="billtip" aria-pressed="${S.tip.mode==='bill'}">On the bill, ${money(S.billTip)}</button>`:''}${pr.map(x=>`<button id="tp${x*10}" data-do="tip" data-v="${x}" aria-pressed="${S.tip.mode==='pct'&&S.tip.pct===x}">${x?x+'%':'None'}</button>`).join('')}<label class="row">Other<input id="tipc" inputmode="decimal" style="width:76px;text-align:right" value="${custom?S.tip.pct:''}" placeholder="0" aria-label="Other gratuity percent">%</label></div>
<div id="sums"></div></section><div id="slips"></div>
<section class="slip"><h2>Send it round</h2><div class="seg">${navigator.share?'<button class="pri" id="share" data-do="share">Share the split</button>':''}<button ${navigator.share?'':'class="pri"'} id="copy" data-do="copy">Copy the split</button><button id="new" data-do="new">New bill, same people</button><button id="clearbill" class="danger" data-do="askclear">Clear Bill</button></div><textarea id="fallback" readonly hidden rows="8" style="width:100%;font:inherit" aria-label="Split as text"></textarea><p class="sm soft" style="margin:8px 0 0">Version ${APP}</p></section>`}
];
function parts(){ /* live bits that must not redraw the field being typed in */
  const c=calc();
  $('foot').innerHTML=S.lines.length?`<div class="bar" role="img" aria-label="Share of the bill by person">${c.per.map(x=>`<i style="--c:${COL[x.p.c%8]};width:${c.items>0?Math.max(0,x.sub/c.items*100):0}%"></i>`).join('')}</div>
<div class="row"><div class="grow"><strong>${money(c.total)}</strong><div class="sm">${c.left?money(c.un)+' left to share':'All shared out'}</div></div>${S.step<3?`<button class="pri" id="next" data-go="${S.step+1}">${['Bill','Share','Totals'][S.step]}</button>`:''}</div>`
  :S.step===0?`<div class="row"><span class="grow">${S.people.length} ${S.people.length===1?'person':'people'}</span><button class="pri" id="next" data-go="1">Next: the bill</button></div>`:'';
  if($('check')){const t=c.items+S.adj+S.billTip;$('check').innerHTML=`<div class="kv tot"><span>Items${S.adj?' and extras':''}</span><span class="num">${money(c.items+S.adj)}</span></div>${S.billTip?`<div class="kv"><span>Service printed on the bill</span><span class="num">${money(S.billTip)}</span></div>`:''}`+
    (S.printed?(t===S.printed?`<div class="note ok">Adds up to the printed total, ${money(S.printed)}.</div>`:`<div class="note">The bill says ${money(S.printed)} but these lines come to ${money(t)}. Check for a missed or misread line.</div>`):'')}
  if($('sums')){
    $('sums').innerHTML=`<div class="kv"><span>Items</span><span class="num">${money(c.items)}</span></div>${S.adj?`<div class="kv"><span>${S.adj<0?'Discount':'Extra charge'}</span><span class="num">${money(S.adj)}</span></div>`:''}<div class="kv"><span>${pctName()}</span><span class="num">${money(c.tip)}</span></div><div class="kv tot"><span>Total</span><span class="num">${money(c.total)}</span></div>
<p class="sm soft" style="margin:12px 0 0">Who’s paying the restaurant?</p><div class="seg" style="margin-bottom:0"><button id="pay-" data-do="payer" data-id="" aria-pressed="${!S.payer}">Everyone</button>${S.people.map(p=>`<button id="pay-${p.id}" data-do="payer" data-id="${p.id}" aria-pressed="${S.payer===p.id}">${esc(nm(p))}</button>`).join('')}</div>`;
    const py=S.people.find(p=>p.id===S.payer);
    $('slips').innerHTML=c.per.map(x=>`<section class="slip"><div class="row big">${av(x.p)}<div class="grow"><h2>${esc(nm(x.p))}</h2><span class="soft sm">${!py?'pays':py===x.p?`pays the bill${c.left?'':`, gets back ${money(c.total-x.total)}`}`:'owes '+(nm(py)==='Me'?'me':esc(nm(py)))}</span></div><span class="owed">${money(x.total)}</span></div>
<div style="margin-top:12px">${x.items.map(i=>`<div class="kv"><span>${isShared(i.l)?(i.of>1?`${esc(i.l.name||'Item')}, shared by ${i.of}`:(i.l.qty>1?i.l.qty+' × ':'')+esc(i.l.name||'Item')):(i.n>1?i.n+' × ':'')+esc(i.l.name||'Item')}</span><span class="num">${money(i.amt)}</span></div>`).join('')||'<span class="soft">Nothing assigned</span>'}
${x.adj?`<div class="kv soft"><span>${S.adj<0?'Discount':'Extra charge'}</span><span class="num">${money(x.adj)}</span></div>`:''}${x.tip?`<div class="kv soft"><span>${pctName()}</span><span class="num">${money(x.tip)}</span></div>`:''}</div></section>`).join('')}
}
function draw(top){
  const f=document.activeElement?.id;
  $('nav').innerHTML=STEPS.map((s,i)=>`<button id="s${i}" data-go="${i}" ${i===S.step?'aria-current="step"':''}>${s}</button>`).join('');
  $('main').innerHTML=(S.sample&&S.step?'<p class="sm" style="color:var(--on);margin:0 0 8px">Sample bill with made-up people and prices.</p>':'')+V[S.step]();
  parts();save();
  if(top)scrollTo(0,0);else if(f){const e=$(f)||$(f.replace(/^m-/,'c-'));e?.focus({preventScroll:true})}
}
function toast(t,u){clearTimeout(tt);undo=u||null;$('toast').innerHTML=`<span>${esc(t)}</span>${u?'<button id="undo" data-do="undo">Undo</button>':'<span style="padding:12px 4px"></span>'}`;$('toast').hidden=false;tt=setTimeout(()=>$('toast').hidden=true,u?7000:2500)}
const line=id=>S.lines.find(l=>l.id===id);
const keep=t=>{const j=JSON.stringify(S);toast(t,j)};
const mk=(qty,name,total)=>({id:uid(),qty,name,total,a:{},shared:false});
function setQty(l,q){
  if(q===l.qty)return;const was=isShared(l);l.qty=q;
  if(q===1)for(const k in l.a)l.a[k]=1;
  else if(was&&!l.shared){if(Object.keys(l.a).length>1)l.shared=true}
  else if(!l.shared&&used(l)>q)l.a={}}
function text(){const c=calc(),py=S.people.find(p=>p.id===S.payer);
  return`${S.place||'The bill'}: ${money(c.total)}${c.tip?` including ${S.tip.mode==='bill'?'service':S.tip.pct+'% gratuity'}`:''}\n\n`+c.per.map(x=>`${nm(x.p)}: ${money(x.total)}${py===x.p?' (paid the bill)':''}\n  ${x.items.map(i=>(isShared(i.l)?(i.of>1?'share of ':i.l.qty>1?i.l.qty+' × ':''):i.n>1?i.n+' × ':'')+(i.l.name||'Item')).join(', ')||'nothing'}`).join('\n')+(c.left?`\n\nStill to share: ${money(c.un)} of items`:'')}
const DO={
  rmperson(d){keep('Person removed');S.people=S.people.filter(p=>p.id!==d.id);S.lines.forEach(l=>delete l.a[d.id]);if(S.payer===d.id)S.payer=S.people[0].id},
  sample(){S.people=['Me','Priya','Tom','Ellie'].map((n,i)=>({id:i?uid():'me',name:n,c:i}));const[a,b,c,d]=S.people.map(p=>p.id);
    S.lines=[[4,'Peroni',2300,{[a]:2,[c]:1}],[2,'Margherita pizza',2200,{[a]:1,[d]:1}],[1,'Sea bass',1950,{[b]:1}],[1,'Ribeye steak',2700,{[c]:1}],[1,'Garlic bread',650,{[a]:1,[b]:1,[c]:1,[d]:1}],[1,'Bottle of Malbec',2900,{}],[3,'Tiramisu',2250,{[b]:1}],[2,'Sparkling water',800,{}]].map(([q,n,t,x])=>({...mk(q,n,t),a:x}));
    Object.assign(S,{place:'The Copper Pot',cur:'£',adj:0,billTip:1969,printed:17719,tip:{mode:'bill',pct:0},payer:'me',sample:true,step:2});return 1},
  addline(){S.lines.push(mk(1,'',0));setTimeout(()=>$('i-'+S.lines.at(-1).id)?.focus())},
  rmline(d){keep('Line deleted');S.lines=S.lines.filter(l=>l.id!==d.id)},
  toggle(d){const l=line(d.id);l.a[d.p]?delete l.a[d.p]:l.a[d.p]=1},
  more(d){const l=line(d.id);if(rest(l)>0)l.a[d.p]=(l.a[d.p]||0)+1},
  less(d){const l=line(d.id);if(l.a[d.p]>1)l.a[d.p]--;else delete l.a[d.p]},
  everyone(d){const l=line(d.id);l.shared=l.qty>1;l.a=Object.fromEntries(S.people.map(p=>[p.id,1]))},
  units(d){const l=line(d.id);l.shared=false;l.a={}},
  clear(d){const l=line(d.id);l.a={};l.shared=false},
  tip(d){S.tip={mode:'pct',pct:+d.v}},billtip(){S.tip={mode:'bill',pct:0}},
  payer(d){S.payer=d.id},stop(){busy?.abort()},mode(d){put(KEYM,d.v);setOpen=true;msg=''},
  new(){keep('Bill cleared');const p=S.people,n=S.n,y=S.payer;S={...fresh(),people:p,payer:y,n,step:1};thumbs=[];msg='';return 1},
  clearall(){busy?.abort();$('sure').close();S=fresh();thumbs=[];msg='';undo=null;$('toast').hidden=true;return 1},
  undo(){if(undo)S=JSON.parse(undo);$('toast').hidden=true},
  async share(){try{await navigator.share({text:text()})}catch(e){if(e.name!=='AbortError')DO.copy()}},
  async copy(){const t=text();try{await navigator.clipboard.writeText(t);toast('Copied, ready to paste')}catch{const e=$('fallback');e.hidden=false;e.value=t;e.focus();e.select()}}
};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.do==='askclear')$('sure').showModal();else if(d.do==='keep')$('sure').close();
  else if(d.go){S.step=+d.go;draw(1)}else if(d.do==='copy'||d.do==='share')DO[d.do]();else if(d.do)draw(DO[d.do](d))});
document.addEventListener('submit',e=>{e.preventDefault();const v=$('newname').value.trim();if(!v)return;
  let c=0;while(c<8&&S.people.some(p=>p.c%8===c))c++;S.people.push({id:uid(),name:v,c:c<8?c:S.people.length});draw();$('newname').focus()});
document.addEventListener('input',e=>{const t=e.target,d=t.dataset;
  if(d.name)S.people.find(p=>p.id===d.name).name=t.value;
  else if(d.f==='name')line(d.id).name=t.value;
  else if(d.f==='total')line(d.id).total=pence(t.value);
  else if(d.f==='qty'){const q=parseInt(t.value);if(q>0)setQty(line(d.id),Math.min(99,q))}
  else if(t.id==='apikey'){put(KEYK,t.value.trim());return}
  else if(t.id==='place')S.place=t.value;
  else if(t.id==='adj')S.adj=pence(t.value);
  else if(t.id==='tipc'){S.tip={mode:'pct',pct:Math.min(100,Math.max(0,parseFloat(t.value)||0))};document.querySelectorAll('[data-do=tip],[data-do=billtip]').forEach(b=>b.ariaPressed=b.dataset.v!==undefined&&+b.dataset.v===S.tip.pct)}
  else return;
  parts();save()});
document.addEventListener('toggle',e=>{if(e.target.className==='set')setOpen=e.target.open},true);
document.addEventListener('change',e=>{const t=e.target;
  if(t.type==='file'&&t.files.length)read([...t.files]);
  else if(t.dataset.f==='qty')t.value=line(t.dataset.id).qty});

/* photo → JPEG → reader.js → lines */
async function shrink(f){const u=URL.createObjectURL(f);try{const i=new Image;i.src=u;await i.decode();const k=Math.min(1,2200/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=i.naturalWidth*k;c.height=i.naturalHeight*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);return await new Promise((y,n)=>c.toBlob(b=>b?y(b):n(),'image/jpeg',.9))}finally{URL.revokeObjectURL(u)}}
const ERR={image:'That photo couldn’t be opened. Try a JPEG or PNG.',offline:'No connection, so the reader couldn’t load. Try again when you’re online, or type the lines in.',nokey:'Add your Anthropic API key under Photo reading below, or switch to reading on this phone.',key:'Anthropic didn’t accept that API key. Check it under Photo reading below.',limit:'Your Anthropic account has reached a limit. Wait a minute and try again.',busy:'Claude is busy right now. Try again shortly, or switch to reading on this phone.'};
async function read(files){
  const ctl=busy=new AbortController;msg='';draw();
  try{
    let blobs;try{blobs=await Promise.all(files.map(shrink))}catch{throw{code:'image'}}
    thumbs.push(...blobs.map(b=>URL.createObjectURL(b)));draw();
    const claude=mode()==='claude',key=get(KEYK);
    if(claude&&!key){setOpen=true;throw{code:'nokey'}}
    const r=await(claude?Reader.withClaude(blobs,{signal:ctl.signal,key}):Reader.onPhone(blobs,{signal:ctl.signal,progress:p=>{if(p&&$('prog'))$('prog').textContent=Math.round(p*100)+'%'}}));
    if(ctl.signal.aborted)return;
    const N=v=>Number.isFinite(+v)?Math.round(+v*100):0;let adj=N(r?.adjustments);
    const got=[];for(const x of Array.isArray(r?.items)?r.items:[]){const t=N(x?.lineTotal);if(t<0){adj+=t;continue}const q=+x?.qty;got.push(mk(Number.isInteger(q)&&q>0&&q<100?q:1,String(x?.name||'Item').slice(0,80),t))}
    if(!got.length){msg='No bill lines found in that photo. Try again closer up and in better light.';return}
    if(S.sample){S.lines=[];S.sample=false;S.place='';S.adj=S.billTip=S.printed=0;S.tip={mode:'pct',pct:0}}
    S.lines=S.lines.filter(l=>l.name||l.total).concat(got);S.adj+=adj;
    if(r.place)S.place=String(r.place).slice(0,60);
    if(typeof r.currency==='string'&&r.currency.trim())S.cur=r.currency.trim().slice(0,4);
    const sv=N(r.service);if(sv>0){S.billTip=sv;S.tip={mode:'bill',pct:0}}
    if(N(r.total)>0)S.printed=N(r.total);
    toast(`${got.length} lines read`)
  }catch(e){if(e?.code!=='cancelled')msg=e?.code==='api'&&e.detail?'Anthropic said: '+e.detail:ERR[e?.code]||'The bill couldn’t be read this time. Try again, or type the lines in.'}
  finally{if(busy===ctl)busy=null;draw()}}
draw();
if('serviceWorker'in navigator&&isSecureContext){
  const sw=navigator.serviceWorker,had=!!sw.controller;let stale=false;
  const refresh=()=>{if(stale&&!busy&&!$('sure').open&&!document.activeElement?.matches('input')){stale=false;location.reload()}};
  sw.addEventListener('controllerchange',()=>{if(had){stale=true;refresh()}}); /* a new version took over: show it, the bill is saved */
  sw.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden){r.update().catch(()=>{});refresh()}})).catch(()=>{});
}
}
