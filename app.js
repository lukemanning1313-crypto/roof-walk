'use strict';
const $=i=>document.getElementById(i),esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// This roof. Everything the walker would otherwise have to type.
const SPOTS=[{n:1,x:.2255,y:.6092,t:'West low point',k:'Dips about 7 inches. Is water reaching the drain?'},{n:2,x:.6005,y:.5168,t:'East low point',k:'Dips about 6 inches, by the possible hatch. Is water reaching the drain?'},{n:3,x:.5826,y:.1992,t:'Dark patch',k:'Shows in the 2016 and 2020 aerials. Water, dirt or an old repair?'}];
const FACTS=[['22 to 26 years old','Best estimate'],['About 25,700 sq ft','All sections'],['Likely loose stone','Pavers at the corners'],['36 to 44 ft up','Main roof']];
const TYPES=['Drain','Standing water','Wall or edge','Unit label','Pipe or hatch','Stone or pavers','Old patch','Ceiling','Other'],LEVEL=['Looks fine','Not sure','Problem'];
const ASK=['When was the roof installed? Any warranty?','Who has the drawings and paperwork?','Where has it leaked?','Tested for asbestos?','New units going on the roof? Can it hold more weight?'];
const CHECKS=[['Drains'],['Standing water'],['Walls and edges'],['Around units and pipes'],['Underfoot'],['Old patches'],['Roof surface'],['Ceilings on the top floor'],['Underside of the roof']]; // answers saved by the first version still print
let db,W,view='plan',cur=null,pdf=null,ver=0,warned=false,rt,inReport=false,placing=[],Z={z:1,x:0,y:0,w:1,h:1,W:1,H:1};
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
const isBad=i=>['Problem','Needs fixing','Urgent'].includes(i.level),used=i=>i.photos.length||i.note.trim()||i.level||(i.type&&!i.spot),spotItem=n=>W.items.find(i=>i.spot==n);
const others=()=>W.items.filter(i=>!i.spot),num=i=>i.spot||4+others().indexOf(i),title=i=>i.spot?SPOTS[i.spot-1].t:i.type||'Photo '+num(i),at=i=>i.spot?SPOTS[i.spot-1]:i;
const svg=p=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${p}</svg>`,CAM=svg('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/>'),X=svg('<path d="M6 6l12 12M18 6L6 18"/>');
async function addPhotos(files,item){let bad=0,made=[];for(const f of files){try{const p=await shrink(f,1600),id='p'+blank().id;await put(id,p.full);const it=item||blank();if(!W.items.includes(it))W.items.push(it);it.photos.push({id,thumb:p.thumb,w:p.w,h:p.h});made.push(it)}catch(e){console.error(e);bad++}}
stale();await flush();if(bad)alert(bad+' photo'+(bad>1?'s':'')+' could not be added. Try again.');return made}
$('cam').onchange=$('lib').onchange=async e=>{const f=[...e.target.files];e.target.value='';if(!f.length)return;const m=await addPhotos(f,cur);if(!cur)placing=m.filter(i=>i.x==null);refresh()};

/* map: stays in place, drag or pinch to look closer, pins can be dragged */
function pins(){return SPOTS.map(p=>{const i=spotItem(p.n),d=i&&used(i);return`<button class="pin spot${d?' did':''}${i&&i==cur?' now':''}" style="left:${p.x*100}%;top:${p.y*100}%" data-spot=${p.n} aria-label="${p.n}, ${p.t}${d?', done':''}"><i>${d?'✓':p.n}</i></button>`}).join('')+others().map(i=>i.x!=null?`<button class="pin${i==cur?' now':''}" style="left:${i.x*100}%;top:${i.y*100}%" data-open="${i.id}" aria-label="Item ${num(i)}"><i>${num(i)}</i></button>`:'').join('')}
function fit(){const s=$('stage').getBoundingClientRect();Z.W=s.width;Z.H=s.height;Z.w=Math.min(s.width,s.height*1840/1190);Z.h=Z.w*1190/1840;$('world').style.width=Z.w+'px';$('world').style.height=Z.h+'px';apply()}
function apply(){const lim=(p,size,box)=>size<=box?(box-size)/2:Math.min(0,Math.max(box-size,p));Z.x=lim(Z.x,Z.w*Z.z,Z.W);Z.y=lim(Z.y,Z.h*Z.z,Z.H);const w=$('world');w.style.transform=`translate(${Z.x}px,${Z.y}px) scale(${Z.z})`;w.style.setProperty('--k',1/Z.z);$('zo').disabled=Z.z<=1.01;$('zi').disabled=Z.z>=5.99}
function zoom(z,cx=Z.W/2,cy=Z.H/2){z=Math.min(6,Math.max(1,z));Z.x=cx-(cx-Z.x)*z/Z.z;Z.y=cy-(cy-Z.y)*z/Z.z;Z.z=z;apply()}
const P=new Map();let g=null;
const stagePt=e=>{const r=$('stage').getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
const spotAt=([x,y])=>{const a=(x-Z.x)/(Z.w*Z.z),b=(y-Z.y)/(Z.h*Z.z);return a<0||b<0||a>1||b>1?null:{x:a,y:b}};
const pair=()=>{const[a,b]=[...P.values()];return{d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,c:[(a[0]+b[0])/2,(a[1]+b[1])/2]}};
$('stage').addEventListener('pointerdown',e=>{if(e.target.closest('.zoom,#place'))return;const p=stagePt(e);P.set(e.pointerId,p);try{$('stage').setPointerCapture(e.pointerId)}catch(x){}
if(P.size==1){const b=e.target.closest('.pin');g={start:p,last:p,moved:false,pin:b,item:b?.dataset.open&&W.items.find(i=>i.id==b.dataset.open)}}else if(g){g.moved=true;g.item=null;g.pair=pair()}});
$('stage').addEventListener('pointermove',e=>{if(!P.has(e.pointerId)||!g)return;const p=stagePt(e);P.set(e.pointerId,p);
if(P.size>1){const n=pair();zoom(Z.z*n.d/g.pair.d,...g.pair.c);Z.x+=n.c[0]-g.pair.c[0];Z.y+=n.c[1]-g.pair.c[1];apply();g.pair=n;return}
if(!g.moved&&Math.hypot(p[0]-g.start[0],p[1]-g.start[1])<9)return;g.moved=true;
if(g.item){const q=spotAt(p);if(q){Object.assign(g.item,q);g.pin.style.left=q.x*100+'%';g.pin.style.top=q.y*100+'%'}}else{Z.x+=p[0]-g.last[0];Z.y+=p[1]-g.last[1];apply()}g.last=p});
const up=e=>{if(!P.delete(e.pointerId)||!g)return;if(P.size){g.last=[...P.values()][0];g.pair=null;return}const t=g;g=null;if(e.type=='pointercancel')return;if(t.moved){if(t.item)save();return}tapMap(t)};
$('stage').addEventListener('pointerup',up);$('stage').addEventListener('pointercancel',up);
$('stage').addEventListener('wheel',e=>{e.preventDefault();zoom(Z.z*Math.exp(-e.deltaY/300),...stagePt(e))},{passive:false});
function tapMap(t){const q=spotAt(t.start);if(placing.length){if(q){Object.assign(placing.shift(),q);save();refresh()}return}
if(t.pin)return openPin(t.pin);if(cur)return close_();if(q){const i=blank(q);W.items.push(i);open_(i)}}
function openPin(b){const n=+b.dataset.spot;if(!n)return open_(W.items.find(i=>i.id==b.dataset.open));let i=spotItem(n);if(!i){i=blank({spot:n});W.items.push(i)}open_(i)}

/* one screen */
function refresh(){W.items=W.items.filter(i=>i==cur||used(i)||placing.includes(i));$('name').textContent=W.name||'Roof walk';$('mi').src=view=='plan'?'plan.jpg':'aerial.jpg';$('pins').innerHTML=pins();document.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v==view));
const n=W.items.reduce((a,i)=>a+i.photos.length,0),pl=placing[0];$('place').hidden=!pl;if(pl)$('place').innerHTML=`<img alt="" src="${pl.photos.at(-1).thumb}"><b>Tap where you took this${placing.length>1?`<small>${placing.length} to place</small>`:''}</b><button data-a=skip>Skip</button>`;
const its=W.items.filter(i=>used(i)).sort((a,b)=>num(a)-num(b));$('tray').hidden=!!cur;$('tray').innerHTML=its.length?`<div class=strip>${its.map(i=>`<button data-item="${i.id}" class="${isBad(i)?'bad':''}" aria-label="${esc(title(i))}">${i.photos[0]?`<img alt="" src="${i.photos[0].thumb}">`:`<em>${esc(i.type||i.level||'Note')}</em>`}<b class="${i.spot?'s':''}">${num(i)}</b></button>`).join('')}</div>`:'<p>Start with 1, 2 and 3. Tap a number to see what to check, or tap anywhere on the roof.</p>';
$('bar').hidden=!!cur;$('bar').innerHTML=`<button class=go data-a=shoot>${CAM}Take photos</button><button data-a=report>Report${n?`<small>${n} photo${n>1?'s':''}</small>`:''}</button>`;if(inReport)drawReport();requestAnimationFrame(fit)}
const shots=i=>`<div class=shots><button class=add data-a=shoot>${CAM}${i.photos.length?'More':'Take photos'}</button>${i.photos.map((q,n)=>`<figure><img alt="Photo ${n+1}" src="${q.thumb}"><button data-dp=${n} aria-label="Remove photo ${n+1}">${X}</button></figure>`).join('')}<button class=add2 data-a=lib>From my<br>photos</button></div>`;
function card(){const c=$('card'),i=cur;c.hidden=!i;c.classList.toggle('float',inReport);if(!i){c.innerHTML='';room();return}const p=i.spot&&SPOTS[i.spot-1];
c.innerHTML=`<div class=ct><h2><b class="${p?'s':''}">${num(i)}</b>${p?p.t:esc(i.type||'What is it?')}</h2><button class=x data-a=done aria-label="Close">${X}</button></div>${p?`<p>${p.k}</p>`:`<div class=pick>${TYPES.map(t=>`<button data-ty="${t}" class="${i.type==t?'on':''}">${t}</button>`).join('')}</div>`}
${shots(i)}<div class=three>${LEVEL.map(t=>`<button data-lv="${t}" class="${i.level==t?'on '+t.split(' ')[0]:''}">${t}</button>`).join('')}</div><textarea data-n rows=1 aria-label="Note" placeholder="Add a note (optional)">${esc(i.note)}</textarea>${used(i)?`<button class=del data-a=rm>${p?'Clear this spot':'Delete'}</button>`:''}`}
function room(){const c=$('card'),up=!c.hidden&&!inReport,side=matchMedia('(orientation:landscape) and (max-height:520px)').matches,a=$('app').style;a.paddingBottom=up&&!side?Math.min(c.offsetHeight+14,innerHeight-230)+'px':'';a.paddingRight=up&&side?c.offsetWidth+14+'px':''}
new ResizeObserver(room).observe($('card'));
function open_(i){cur=i;refresh();card()}
function close_(){cur=null;card();save();refresh()}

/* camera that stays open: one tap saves, keep shooting */
let noCam=false,stream=null,shotN=0,made=[],busy=false;
async function shoot(){shotN=0;made=[];if(noCam||!navigator.mediaDevices?.getUserMedia)return $('cam').click();$('nocam').hidden=true;
$('camera').hidden=false;$('camwhat').textContent=cur?title(cur):'Take as many as you need';$('labels').innerHTML='';$('last').innerHTML='';$('last').hidden=true;$('shut').disabled=true;
try{await start()}catch(e){console.warn(e.name);endCam();noCam=true;$('nocam').hidden=false}}
async function start(){endCam();const st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}}});if($('camera').hidden){st.getTracks().forEach(t=>t.stop());return}stream=st;const v=$('vid');v.srcObject=st;await v.play();$('shut').disabled=false}
function endCam(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('vid').srcObject=null}
document.addEventListener('visibilitychange',()=>{if($('camera').hidden)return;if(document.hidden)endCam();else start().catch(()=>closeCam())});
async function snap(){const v=$('vid');if(busy||!v.videoWidth)return;busy=true;$('camera').classList.add('flash');setTimeout(()=>$('camera').classList.remove('flash'),140);
try{const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);const b=await new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(Error('no picture')),'image/jpeg',.92)),[i]=await addPhotos([b],cur);if(i){shotN++;if(!cur)made.push(i);$('last').hidden=false;$('last').innerHTML=`<img alt="" src="${i.photos.at(-1).thumb}"><b>${shotN} saved</b>`;labels()}}catch(e){alert('That photo was not saved. Try again.')}busy=false}
function labels(){const i=made.at(-1);$('labels').innerHTML=i?TYPES.map(t=>`<button data-lab="${t}" class="${i.type==t?'on':''}">${t}</button>`).join(''):''}
function closeCam(){endCam();$('camera').hidden=true;if(!cur)placing=made.filter(i=>i.x==null);refresh();card()}

/* the report is the prep sheet, with your photos added */
const slot=(i,p)=>{const u=i&&used(i);return`<section class="rs${u?'':' empty'}"><button class=rh ${i?`data-item="${i.id}"`:`data-spot=${p.n}`}><b class="${p?'s':''}">${p?p.n:num(i)}</b><span><strong>${esc(p?p.t:title(i))}</strong>${i?.level?`<em class="${i.level.split(' ')[0]}">${esc(i.level)}</em>`:''}<small>${esc(i?.note||(u?'Tap to add a note':p?.k||'Tap to add a note'))}</small></span></button>${i?.photos.length?`<div class=rp>${i.photos.map(q=>`<img alt="" data-full="${q.id}" src="${q.thumb}">`).join('')}</div>`:''}<button class=radd data-shoot="${i?i.id:'s'+p.n}">${CAM}${i?.photos.length?'Add photos':'Take photos'}</button></section>`};
const answered=()=>`${Object.values(W.ask).filter(Boolean).length} of ${ASK.length} answered`;
function drawReport(){const r=$('rbody'),y=$('report').scrollTop,q=$('qs')?.open;r.innerHTML=`<div class=rt><h1>Roof report</h1><p>${esc(W.name||'')}${W.name?', ':''}${esc(W.date)}${W.with?'. With '+esc(W.with):''}</p></div>
<div class=facts>${FACTS.map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('')}</div><div class=rmap><img alt="Roof diagram" src="plan.jpg"><div class=rpins>${pins().replace(/<button/g,'<span').replace(/<\/button/g,'</span').replace(/ data-(spot|open)=("[^"]*"|\d+)/g,'')}</div></div><img class=wide alt="Legend for the roof diagram" src="leg.jpg">
<h2>Check first</h2>${SPOTS.map(p=>slot(spotItem(p.n),p)).join('')}${others().filter(used).length?'<h2>More from the roof</h2>':''}${others().filter(used).map(i=>slot(i)).join('')}
<button class="wide more" data-shoot=new>${CAM}Add more photos</button><h2>Roof age</h2><img class=wide alt="2000 and 2004 aerials. Pavers appear by 2004, so the roof was likely replaced between those years." src="age.jpg">
<h2>What stood out</h2><textarea data-f=sum aria-label="What stood out" placeholder="Optional">${esc(W.sum)}</textarea><div class=three>${['Dry','Wet','Raining'].map(t=>`<button data-we="${t}" class="${W.weather==t?'on':''}">${t}</button>`).join('')}</div>
<details id=qs ${q?'open':''}><summary>Questions and answers<small>${answered()}</small></summary>${ASK.map((q,n)=>`<label>${q}<textarea data-q=${n} rows=1>${esc(W.ask[n])}</textarea></label>`).join('')}</details>
<details><summary>Names and date</summary>${[['name','Building'],['who','Your name'],['with','With'],['date','Date']].map(([k,l])=>`<label>${l}<input data-f="${k}" value="${esc(W[k])}" autocomplete=off></label>`).join('')}<button class=del data-a=wipe>Erase everything and start over</button></details>`;$('report').scrollTop=y;
r.querySelectorAll('[data-full]').forEach(async e=>{const d=await get(e.dataset.full);if(d)e.src=d});prep()}
function prep(){clearTimeout(rt);const s=$('send');s.disabled=$('see').disabled=true;s.textContent='One moment…';rt=setTimeout(async()=>{const v=ver;try{const b=await build();if(v!=ver||!inReport)return;pdf=b;s.disabled=$('see').disabled=false;s.textContent='Send report'}catch(x){if(v!=ver||!inReport)return;console.error(x);s.textContent='Could not make it';alert('The report could not be made: '+x.message)}},500)}

document.addEventListener('input',e=>{const d=e.target.dataset;if(d.f)W[d.f]=e.target.value;else if(d.q){W.ask[d.q]=e.target.value;$('qs').querySelector('small').textContent=answered()}else if('n'in d&&cur)cur.note=e.target.value;else return;save()});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(b.closest('#stage')&&b.classList.contains('pin')){if(e.detail==0)openPin(b);return}
if(d.item)open_(W.items.find(i=>i.id==d.item));else if(d.spot)openPin(b);
else if(d.v){view=d.v;refresh()}else if(d.lv){cur.level=cur.level==d.lv?'':d.lv;save();refresh();card()}else if(d.ty){cur.type=cur.type==d.ty?'':d.ty;save();const s=b.parentNode.scrollLeft;refresh();card();$('card').querySelector('.pick').scrollLeft=s}
else if(d.lab){const i=made.at(-1);i.type=i.type==d.lab?'':d.lab;save();const s=$('labels').scrollLeft;labels();$('labels').scrollLeft=s}
else if(d.we){W.weather=W.weather==d.we?'':d.we;b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.we==W.weather));save()}
else if(d.shoot){if(d.shoot=='new')cur=null;else if(d.shoot[0]=='s'){cur=blank({spot:+d.shoot[1]});W.items.push(cur)}else cur=W.items.find(i=>i.id==d.shoot);await shoot()}
else if(d.dp){if(confirm('Remove this photo?')){const[p]=cur.photos.splice(+d.dp,1);stale();await flush();await del(p.id);refresh();card()}}
else if(d.a)await A[d.a]()});
const A={shoot,native:()=>{$('camera').hidden=true;$('cam').click()},snap,camdone:closeCam,lib:()=>$('lib').click(),done:close_,skip:()=>{placing.shift();refresh()},zi:()=>zoom(Z.z*1.7),zo:()=>zoom(Z.z/1.7),all:()=>zoom(1),
report:()=>{placing=[];inReport=true;$('report').hidden=false;$('report').scrollTop=0;drawReport()},back:()=>{inReport=false;$('report').hidden=true;cur=null;card();refresh()},
rm:async()=>{if(!confirm('Delete this and its photos?'))return;const i=cur;W.items.splice(W.items.indexOf(i),1);cur=null;stale();await flush();for(const p of i.photos)await del(p.id);card();refresh()},
wipe:async()=>{if(!confirm('Erase every photo and note on this phone? This cannot be undone. Send the report first if you need it.'))return;await tx('kv','readwrite',s=>s.clear());W=fresh();pdf=null;ver++;await flush();A.back()},
send:async()=>{if(!pdf)return;const f=new File([pdf],fn(),{type:'application/pdf'});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(x){if(x.name!='AbortError')A.see()}}else A.see()},
see:()=>{if(!pdf)return;const u=URL.createObjectURL(pdf),a=document.createElement('a');a.href=u;a.download=fn();a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4)}};
const fn=()=>'Roof report'+(W.name?' - '+W.name.replace(/[^\w .-]/g,''):'')+'.pdf';
const cl=t=>String(t??'').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\u2013\u2014]/g,'-').replace(/\u2026/g,'...').replace(/[^\x20-\x7e\xa0-\xff\n]/g,'');
const load=(u,left=2)=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>left?setTimeout(()=>load(u,left-1).then(ok,no),300):no(Error('a picture did not load'));i.src=u});
const jpg=(im,w)=>{const c=document.createElement('canvas');c.width=Math.min(w,im.naturalWidth);c.height=c.width*im.naturalHeight/im.naturalWidth;c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c};
async function build(){const D=new jspdf.jsPDF({unit:'pt',format:'letter',compress:true}),L=36,R=576,B=742,G=[23,68,58],INK=[22,35,31],DIM=[70,86,80];let y=0;
const page=()=>{D.addPage();y=44},need=h=>{if(y+h>B)page()},txt=(t,{s=11,b=0,x=L,w=R-x,c=INK,g=4}={})=>{const set=()=>D.setFont('helvetica',b?'bold':'normal').setFontSize(s).setTextColor(...c);set();for(const l of D.splitTextToSize(cl(t),w)){need(s*1.3);set();D.text(l,x,y+s*.8);y+=s*1.3}y+=g},head=(t,n=60)=>{need(n);y+=8;txt(t,{s:15,b:1,c:G,g:6})};
const dot=(n,x,yy,spot)=>{D.setFillColor(...(spot?G:[29,98,168]));D.circle(x,yy,9,'F');D.setFont('helvetica','bold').setFontSize(10).setTextColor(255);D.text(String(n),x,yy+3.5,{align:'center'})};
D.setFillColor(...G);D.rect(0,0,612,72,'F');D.setFont('helvetica','bold').setFontSize(21).setTextColor(255);D.text('Roof report',L,34);D.setFont('helvetica','normal').setFontSize(10.5);D.text(cl([W.name,W.date,W.who&&'Walked by '+W.who,W.with&&'With '+W.with,W.weather].filter(Boolean).join('   |   ')),L,54);y=84;
FACTS.forEach(([a,b],n)=>{const x=L+n*135;D.setDrawColor(197,207,203).rect(x,y,135,38);D.setFont('helvetica','bold').setFontSize(11).setTextColor(...G);D.text(a,x+7,y+16);D.setFont('helvetica','normal').setFontSize(8.5).setTextColor(...DIM);D.text(b,x+7,y+29)});y+=48;
const m=jpg(await load('plan.jpg'),1840),c=m.getContext('2d'),r=22;c.textAlign='center';c.textBaseline='middle';c.font='bold 25px Helvetica,Arial,sans-serif';for(const i of[...SPOTS.map(p=>({...p,spot:p.n})),...others()]){if(i.x==null)continue;const X=i.x*m.width,Y=i.y*m.height;c.beginPath();c.arc(X,Y,r,0,7);c.fillStyle=i.spot?'#17443a':'#1d62a8';c.fill();c.lineWidth=4;c.strokeStyle='#fff';c.stroke();c.fillStyle='#fff';c.fillText(num(i),X,Y+1)}
const mh=540*m.height/m.width;D.addImage(m.toDataURL('image/jpeg',.88),'JPEG',L,y,540,mh);y+=mh+4;const lg=jpg(await load('leg.jpg'),1480),lh=480*lg.height/lg.width;D.addImage(lg.toDataURL('image/jpeg',.9),'JPEG',L+30,y,480,lh);y+=lh+8;
const bad=W.items.filter(isBad).sort((a,b)=>num(a)-num(b));if(bad.length){head('Problems found');bad.forEach(i=>txt(`${num(i)}. ${title(i)}${i.note?': '+i.note:''}`))}if(W.sum){head('What stood out');txt(W.sum)}
const row=async(i,p)=>{const ph=i?.photos||[],H=ph.length?235:46;need(H);dot(p?p.n:num(i),L+9,y+9,p);D.setFont('helvetica','bold').setFontSize(12.5).setTextColor(...INK);const t=cl(p?p.t:title(i));D.text(t,L+26,y+13);if(i?.level){const x=L+34+D.getTextWidth(t);D.setFontSize(10).setTextColor(...(isBad(i)?[168,44,21]:i.level=='Not sure'?[131,85,0]:[31,122,77]));D.text(cl(i.level),x,y+13)}y+=22;if(i?.note)txt(i.note,{x:L+26});else if(p&&!(i&&used(i)))txt('Not checked yet. '+p.k,{x:L+26,c:DIM,s:10});
for(let k=0;k<ph.length;k+=2){const pr=ph.slice(k,k+2),S=pr.map(q=>{const s=Math.min(264/q.w,ph.length==1?250:198/q.h,250/q.h);return[q.w*s,q.h*s]}),h=Math.max(...S.map(d=>d[1]));need(h+8);for(const[j,q]of pr.entries()){const d=await get(q.id);if(!d)throw Error('photo missing on item '+num(i));D.addImage(d,'JPEG',L+j*276,y,...S[j])}y+=h+10}y+=8};
page();head('Check first');for(const p of SPOTS)await row(spotItem(p.n),p);const o=others().filter(used);if(o.length){head('More from the roof',o[0].photos.length?290:100);for(const i of o)await row(i)}
const ag=jpg(await load('age.jpg'),1480),ah=540*ag.height/ag.width;need(ah+50);head('Roof age: probably 22 to 26 years');D.addImage(ag.toDataURL('image/jpeg',.88),'JPEG',L,y,540,ah);y+=ah+8;
const ck=CHECKS.map((q,n)=>[q[0],W.checks[n]]).filter(q=>q[1]);if(ck.length){head('Checklist');ck.forEach(([t,v])=>txt(`${t}: ${v.a}${v.n?'. '+v.n:''}`))}
const qa=ASK.map((q,n)=>[q,W.ask[n]]).filter(q=>q[1]);if(qa.length){head('Answers');qa.forEach(([q,v])=>{txt(q,{b:1,g:1});txt(v,{g:7})})}
const N=D.getNumberOfPages();for(let i=1;i<=N;i++){D.setPage(i).setFont('helvetica','normal').setFontSize(8).setTextColor(110,122,117);D.text('Sizes and markings are from aerials and approximate. Walk-through notes, not an engineering or roofing inspection.',L,770);D.text(`${i} of ${N}`,R,770,{align:'right'})}return D.output('blob')}
addEventListener('resize',()=>{room();fit()});
(async()=>{db=await new Promise((ok,no)=>{const r=indexedDB.open('roof-walk',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});W=await get('walk')||fresh();
const h=hash();if(h.name)W.name=h.name;if(h.with)W.with=h.with;W.ask??={};W.checks??={};if(W.map){W.map=0;W.items.forEach(i=>{delete i.x;delete i.y})}W.items=W.items.filter(used);W.items.forEach(i=>{if(i.level=='Just a record')i.level='';if(i.level=='Keep an eye on')i.level='Not sure'});
refresh();new ResizeObserver(()=>fit()).observe($('stage'));navigator.storage?.persist?.();if('serviceWorker'in navigator&&location.protocol=='https:')navigator.serviceWorker.register('sw.js')})().catch(e=>{document.body.innerHTML='<h1>This browser is blocking storage</h1><p>Open the link in Safari or Chrome with private browsing turned off.</p>';console.error(e)});
