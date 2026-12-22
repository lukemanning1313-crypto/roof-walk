'use strict';
const $=i=>document.getElementById(i),esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// This roof. Everything the walker would otherwise have to type.
const SPOTS=[{n:1,x:.2255,y:.6092,t:'West low point',k:'The roof dips about 7 inches here. Find the drain. Is water reaching it?'},{n:2,x:.6005,y:.5168,t:'East low point',k:'The roof dips about 6 inches here, next to the possible roof hatch. Find the drain. Is water reaching it?'},{n:3,x:.5826,y:.1992,t:'Dark patch',k:'It shows in the same place in the 2016 and 2020 aerial photos. Is it water, dirt or an old repair?'}];
const FACTS=[['Roof age','Probably replaced between 2000 and 2004, judging by old aerial photos'],['Size','About 25,700 sq ft in all. The main roof is about 181 by 121 ft'],['Surface','Likely loose stone, with concrete pavers at the corners'],['Height','Main roof is 36 to 44 ft up. The east roof is about 6 ft lower']];
const TYPES=['Drain','Standing water','Wall or edge','Rooftop unit','Pipe or vent','Stone or pavers','Old patch','Ceiling stain','Other'],LEVEL=['Looks fine','Not sure','Problem'];
const ASK=['When was the roof installed? Any drawings?','Is there a warranty? Who has the paperwork?','Where has it leaked, and who fixed it?','Any asbestos testing, including the roofing?','Will new units go on the roof? Has an engineer checked what it can hold?'];
const CHECKS=[['Drains'],['Standing water'],['Walls and edges'],['Around units and pipes'],['Underfoot'],['Old patches'],['Roof surface'],['Ceilings on the top floor'],['Underside of the roof']]; // answers saved by the first version still print
let db,W,view='plan',big=false,cur=null,pdf=null,ver=0,warned=false,rt;
const stale=()=>{pdf=null;ver++;if($('send'))prep()};
const tx=(st,m,f)=>new Promise((ok,no)=>{const t=db.transaction(st,m),r=f(t.objectStore(st));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const put=(k,v)=>tx('kv','readwrite',s=>s.put(v,k)),get=k=>tx('kv','readonly',s=>s.get(k)),del=k=>tx('kv','readwrite',s=>s.delete(k));

const hash=()=>{const[n,...r]=location.hash.slice(1).split('&'),d=t=>{try{return decodeURIComponent(t)}catch(e){return t}};return{name:d(n||''),with:d((r.find(x=>x.startsWith('with='))||'').slice(5))}};
const fresh=()=>({...hash(),who:'',date:new Date().toLocaleDateString('en-US'),weather:'',items:[],checks:{},ask:{},sum:''});
let tm;function save(){stale();clearTimeout(tm);tm=setTimeout(flush,250)}
async function flush(){clearTimeout(tm);try{await put('walk',W)}catch(e){if(!warned){warned=true;alert('This phone would not save the last change. It may be out of space. Make the report now so nothing is lost.')}}}
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>document.hidden&&flush());
async function shrink(file,max){const u=URL.createObjectURL(file);try{const im=new Image();im.src=u;await im.decode();const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);const t=document.createElement('canvas'),q=Math.min(1,200/Math.max(c.width,c.height));t.width=Math.round(c.width*q);t.height=Math.round(c.height*q);t.getContext('2d').drawImage(c,0,0,t.width,t.height);return{full:c.toDataURL('image/jpeg',.8),thumb:t.toDataURL('image/jpeg',.7),w:c.width,h:c.height}}finally{URL.revokeObjectURL(u)}}

const blank=o=>({id:Date.now()+'-'+Math.random().toString(36).slice(2,7),type:'',level:'',note:'',photos:[],...o});
const isBad=i=>['Problem','Needs fixing','Urgent'].includes(i.level),used=i=>i.photos.length||i.note.trim()||i.level||(i.type&&!i.spot);
const num=i=>i.spot||4+W.items.filter(x=>!x.spot).indexOf(i),title=i=>i.spot?SPOTS[i.spot-1].t+(i.type?', '+i.type.toLowerCase():''):i.type||'Not labeled yet',sorted=()=>[...W.items].sort((a,b)=>num(a)-num(b));
const icon='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>';
async function addPhotos(files,item){let bad=0,it=item;for(const f of files){try{const p=await shrink(f,1600),id='p'+blank().id;await put(id,p.full);if(!it){it=blank();W.items.push(it)}it.photos.push({id,thumb:p.thumb,w:p.w,h:p.h})}catch(e){bad++}}
stale();await flush();if(bad)alert(bad+' photo'+(bad>1?'s':'')+' could not be added. Try again.');return it}
$('cam').onchange=$('lib').onchange=async e=>{const f=[...e.target.files];e.target.value='';if(!f.length)return;const it=await addPhotos(f,cur);if(it)open_(it)};
const pins=on=>SPOTS.map(p=>{const i=W.items.find(x=>x.spot==p.n),d=i&&used(i);return`<button class="pin spot${d?' did':''}" style="left:${p.x*100}%;top:${p.y*100}%" ${on?`data-spot=${p.n}`:'disabled'} aria-label="Spot ${p.n}, ${p.t}${d?', done':''}">${d?'✓':p.n}</button>`}).join('')+W.items.map(i=>!i.spot&&i.x!=null?`<button class="pin${i==cur?' now':''}" style="left:${i.x*100}%;top:${i.y*100}%" ${on?`data-open="${i.id}"`:'disabled'} aria-label="Item ${num(i)}">${num(i)}</button>`:'').join('');
function render(){const n=W.items.reduce((a,i)=>a+i.photos.length,0);$('main').innerHTML=`<header><h1>${esc(W.name||'Roof walk')}</h1><p>Tap the roof where something is, or just take a photo.</p></header>
<div class=mapbox><div class="scroll${big?' big':''}" id=sc><div class=map id=map><img id=mi alt="Roof seen from above" src="${view}.jpg">${pins(1)}</div></div><div class=tools><div class=seg><button data-v=aerial class="${view=='aerial'?'on':''}">Aerial</button><button data-v=plan class="${view=='plan'?'on':''}">Drawing</button></div><button data-a=big>${big?'Zoom out':'Zoom in'}</button></div></div>
${view=='plan'?'<p class=key><i class=low></i>Low area <i class=pav></i>Likely pavers <i class=sto></i>Likely stone <b>H</b>Possible hatch</p>':''}
<h2>Check these first</h2>${SPOTS.map(p=>{const i=W.items.find(x=>x.spot==p.n),d=i&&used(i);return`<button class=item data-spot=${p.n}>${i?.photos[0]?`<img alt="" src="${i.photos[0].thumb}">`:`<em class="${d?'did':''}">${d?'✓':p.n}</em>`}<div><b>${p.t}</b><span>${d?esc([i.level,i.note].filter(Boolean).join('. ')||'Photo saved'):p.k}</span></div></button>`}).join('')}
${W.items.some(i=>!i.spot)?`<h2>Your other photos and notes</h2>`:''}${W.items.filter(i=>!i.spot).map(i=>`<button class=item data-open="${i.id}">${i.photos[0]?`<img alt="" src="${i.photos[0].thumb}">`:`<em class=mine>${num(i)}</em>`}<div><b>${num(i)}. ${esc(title(i))}</b><span>${esc([i.level,i.note].filter(Boolean).join('. ')||'Tap to add a note')}</span></div></button>`).join('')}
<details><summary>What we already know</summary>${FACTS.map(([a,b])=>`<p><b>${a}</b><br>${b}</p>`).join('')}</details>
<details id=qs ${render.q?'open':''}><summary>Questions to ask</summary>${ASK.map((q,n)=>`<label>${q}<textarea data-q=${n} rows=2>${esc(W.ask[n])}</textarea></label>`).join('')}</details>`;
$('nav').innerHTML=`<button class=go data-a=cam>${icon}Take photo</button><button data-a=report>Report${n?` <small>${n} photo${n>1?'s':''}</small>`:''}</button>`;
$('qs').ontoggle=e=>render.q=e.target.open}
function show(h){const s=$('sheet');s.hidden=false;s.innerHTML=`<div>${h}</div>`;document.body.style.overflow='hidden'}
function open_(i){const same=cur==i,y=same?$('sheet').scrollTop:0;cur=i;const p=i.spot&&SPOTS[i.spot-1];
show(`<div class=top><h1>${p?`${p.n}. ${p.t}`:'Item '+num(i)}</h1><button class="go" data-a=done>Done</button></div>${p?`<p class=know>${p.k}</p>`:''}
<div class=shots>${i.photos.map((q,n)=>`<figure><img alt="Photo ${n+1}" data-p="${q.id}" src="${q.thumb}"><button data-dp=${n} aria-label="Remove photo ${n+1}">✕</button></figure>`).join('')}<button class=add data-a=cam>${icon}${i.photos.length?'Add another':'Take photo'}</button></div><button class=link data-a=lib>Choose from my photos</button>
<h2>How does it look?</h2><div class="chips three">${LEVEL.map(t=>`<button data-lv="${t}" class="${i.level==t?'on '+t.split(' ')[0]:''}">${t}</button>`).join('')}</div>
${p?'':`<h2>What is it?</h2><div class=chips>${TYPES.map(t=>`<button data-ty="${t}" class="${i.type==t?'on':''}">${t}</button>`).join('')}</div>`}
<label>Note<textarea data-n placeholder="Type it, or tap the microphone on your keyboard and say it">${esc(i.note)}</textarea></label>
${p?'':`<h2>Where is it?</h2><p class=dim>${i.x==null?'Tap the roof to mark it. You can skip this.':'Tap the roof to move it.'}</p><div class=map id=mini><img alt="Roof map" src="${view}.jpg">${pins(0)}</div>`}
<button class="link bad" data-a=rm>Delete this</button>`);$('sheet').scrollTop=y;
i.photos.forEach(async q=>{const d=await get(q.id),e=$('sheet').querySelector(`[data-p="${q.id}"]`);if(d&&e)e.src=d})}
function close_(){if(cur&&!used(cur)){W.items.splice(W.items.indexOf(cur),1);save()}cur=null;$('sheet').hidden=true;$('sheet').innerHTML='';document.body.style.overflow='';const y=scrollY;render();scrollTo(0,y)}
const field=(k,l)=>`<label>${l}<input data-f="${k}" value="${esc(W[k])}" autocomplete=off></label>`;
function report(){show(`<div class=top><h1>Report</h1><button data-a=done>Back</button></div><p class=dim>${W.items.length?'Everything you saved goes into one PDF.':'Nothing saved yet. You can still look at the report.'}</p>
<h2>Weather on the roof</h2><div class="chips three">${['Dry','Wet','Raining'].map(t=>`<button data-we="${t}" class="${W.weather==t?'on':''}">${t}</button>`).join('')}</div>
<label>What stood out?<textarea data-f=sum placeholder="Optional. A sentence or two is plenty.">${esc(W.sum)}</textarea></label>
<button class="go wide" id=send data-a=send disabled>Getting it ready…</button><button class=wide id=see data-a=see disabled>Open or save it</button><p class=dim>Your photos stay only on this phone until you send this.</p>
<details><summary>Names and date</summary>${field('name','Building')}${field('who','Your name')}${field('with','With')}${field('date','Date')}</details><button class="link bad" data-a=wipe>Erase everything and start over</button>`);prep()}
function prep(){clearTimeout(rt);const s=$('send');s.disabled=$('see').disabled=true;s.textContent='Getting it ready…';rt=setTimeout(async()=>{const v=ver;try{const b=await build();if(v!=ver||!$('send'))return;pdf=b;$('send').disabled=$('see').disabled=false;$('send').textContent='Send the report'}catch(x){console.error(x);if($('send'))$('send').textContent='The report could not be made';alert('The report could not be made: '+x.message)}},500)}
document.addEventListener('input',e=>{const d=e.target.dataset;if(d.f)W[d.f]=e.target.value;else if(d.q)W.ask[d.q]=e.target.value;else if('n'in d&&cur)cur.note=e.target.value;else return;save()});
const at=(e,m)=>{const r=m.querySelector('img').getBoundingClientRect();return{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}};
document.addEventListener('click',async e=>{const b=e.target.closest('button');
if(!b){let m=e.target.closest('#map');if(m){const i=blank(at(e,m));W.items.push(i);open_(i)}else if(cur&&(m=e.target.closest('#mini'))){Object.assign(cur,at(e,m));save();open_(cur)}return}
const d=b.dataset;if(d.open)open_(W.items.find(i=>i.id==d.open));
else if(d.spot){const n=+d.spot;let i=W.items.find(x=>x.spot==n);if(!i){i=blank({spot:n});W.items.push(i)}open_(i)}
else if(d.v){view=d.v;const y=scrollY;render();scrollTo(0,y)}
else if(d.lv){cur.level=cur.level==d.lv?'':d.lv;save();open_(cur)}else if(d.ty){cur.type=cur.type==d.ty?'':d.ty;save();open_(cur)}
else if(d.we){W.weather=d.we;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x==b));save()}
else if(d.dp){if(confirm('Remove this photo?')){const[p]=cur.photos.splice(+d.dp,1);stale();await flush();await del(p.id);open_(cur)}}
else if(d.a)await A[d.a](b)});
const A={cam:()=>$('cam').click(),lib:()=>$('lib').click(),big:()=>{big=!big;const y=scrollY;render();scrollTo(0,y);if(big)$('sc').scrollLeft=($('sc').scrollWidth-$('sc').clientWidth)/2},done:close_,report,
rm:async()=>{if(used(cur)&&!confirm('Delete this and its photos?'))return;const i=cur;W.items.splice(W.items.indexOf(i),1);cur=null;stale();await flush();for(const p of i.photos)await del(p.id);close_()},
wipe:async()=>{if(!confirm('Erase every photo and note on this phone? This cannot be undone. Send the report first if you need it.'))return;await tx('kv','readwrite',s=>s.clear());W=fresh();pdf=null;ver++;await flush();close_()},
send:async()=>{if(!pdf)return;const f=new File([pdf],fn(),{type:'application/pdf'});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(x){if(x.name!='AbortError')A.see()}}else A.see()},
see:()=>{if(!pdf)return;const u=URL.createObjectURL(pdf),a=document.createElement('a');a.href=u;a.download=fn();a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4)}};
const fn=()=>'Roof walk'+(W.name?' - '+W.name.replace(/[^\w .-]/g,''):'')+'.pdf';
const cl=t=>String(t??'').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/[^\x20-\x7e\xa0-\xff\n]/g,'');
async function build(){const P=new jspdf.jsPDF({unit:'pt',format:'letter',compress:true}),L=46,R=566,B=742;let y=56;
const need=h=>{if(y+h>B){P.addPage();y=56}},txt=(t,{s=11,b=0,x=L,w=R-x,c=[22,35,31],g=4}={})=>{P.setFont('helvetica',b?'bold':'normal').setFontSize(s);for(const l of P.splitTextToSize(cl(t),w)){need(s*1.3);P.setFont('helvetica',b?'bold':'normal').setFontSize(s).setTextColor(...c);P.text(l,x,y+s*.8);y+=s*1.3}y+=g},head=t=>{need(60);y+=10;txt(t,{s:15,b:1,c:[23,68,58],g:5})};
txt('Roof walk',{s:25,b:1,g:2});if(W.name)txt(W.name,{s:15,g:4});txt([W.date,W.who&&'Walked by '+W.who,W.with&&'With '+W.with,W.weather&&'Weather: '+W.weather].filter(Boolean).join('   |   '),{c:[85,100,95],g:8});
if(W.sum){head('What stood out');txt(W.sum)}
const bad=W.items.filter(isBad);if(bad.length){head('Problems found');bad.forEach(i=>txt(`${num(i)}. ${title(i)}${i.note?': '+i.note:''}`))}
head('What we knew before the walk');FACTS.forEach(([a,b])=>txt(`${a}. ${b}`,{g:2}));
const im=new Image();im.src='plan.jpg';await im.decode();const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext('2d');g.drawImage(im,0,0);const r=c.width/62;g.textAlign='center';g.textBaseline='middle';g.font=`bold ${r*1.15}px sans-serif`;[...SPOTS.map(p=>({x:p.x,y:p.y,spot:p.n})),...W.items.filter(i=>!i.spot)].forEach(i=>{if(i.x==null)return;const x=i.x*c.width,q=i.y*c.height;g.beginPath();g.arc(x,q,r,0,7);g.fillStyle=i.spot?'#c8391f':'#1d62a8';g.fill();g.lineWidth=r/5;g.strokeStyle='#fff';g.stroke();g.fillStyle='#fff';g.fillText(num(i),x,q)});
let mw=R-L,mh=mw*c.height/c.width;if(mh>560){mw*=560/mh;mh=560}need(mh+70);head('Roof map');P.addImage(c.toDataURL('image/jpeg',.85),'JPEG',L,y,mw,mh);y+=mh+8;txt('Numbers match the items below. Red spots 1 to 3 were picked from aerial photos before the walk. The drawing is approximate.',{s:9,c:[85,100,95]});
if(W.items.length){need(W.items[0].photos.length?330:110);head('Photos and notes');for(const i of sorted()){need(i.photos.length?250:44);txt(`${num(i)}. ${title(i)}${i.level?'  ('+i.level+')':''}`,{s:12,b:1,g:2});if(i.note)txt(i.note);for(let k=0;k<i.photos.length;k+=2){const pr=i.photos.slice(k,k+2),D=pr.map(p=>{const s=Math.min(254/p.w,250/p.h);return[p.w*s,p.h*s]}),h=Math.max(...D.map(d=>d[1]));need(h+8);for(const[j,p]of pr.entries()){const d=await get(p.id);if(!d)throw Error('photo missing on item '+num(i));P.addImage(d,'JPEG',L+j*264,y,...D[j])}y+=h+10}y+=6}}
const ck=CHECKS.map((q,n)=>[q[0],W.checks[n]]).filter(q=>q[1]);if(ck.length){head('Checklist');ck.forEach(([t,v])=>txt(`${t}: ${v.a}${v.n?'. '+v.n:''}`))}
const qa=ASK.map((q,n)=>[q,W.ask[n]]).filter(q=>q[1]);if(qa.length){head('Answers');qa.forEach(([q,v])=>{txt(q,{b:1,g:1});txt(v,{g:7})})}
const N=P.getNumberOfPages();for(let i=1;i<=N;i++){P.setPage(i).setFont('helvetica','normal').setFontSize(8).setTextColor(110,122,117);P.text('Walk-through notes, not an engineering or roofing inspection.',L,768);P.text(`${i} of ${N}`,R,768,{align:'right'})}return P.output('blob')}
(async()=>{db=await new Promise((ok,no)=>{const r=indexedDB.open('roof-walk',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});W=await get('walk')||fresh();
const h=hash();if(h.name)W.name=h.name;if(h.with)W.with=h.with;W.ask??={};W.checks??={};if(W.map){W.map=0;W.items.forEach(i=>{delete i.x;delete i.y})}W.items=W.items.filter(used);W.items.forEach(i=>{if(i.level=='Just a record')i.level='';if(i.level=='Keep an eye on')i.level='Not sure'});
render();navigator.storage?.persist?.();if('serviceWorker'in navigator&&location.protocol=='https:')navigator.serviceWorker.register('sw.js')})().catch(e=>{$('main').innerHTML='<h1>This browser is blocking storage</h1><p>Open the link in Safari or Chrome with private browsing turned off.</p>';console.error(e)});
