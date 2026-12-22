'use strict';
const $=i=>document.getElementById(i),esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// This roof. Everything the walker would otherwise have to type.
const SPOTS=[{n:1,x:.2255,y:.6092,t:'West low point',k:'The roof slopes down about 7 inches to here. Is water reaching the drain?'},{n:2,x:.6005,y:.5168,t:'East low point',k:'The roof slopes down about 6 inches to here, by the possible hatch. Is water reaching the drain?'},{n:3,x:.5826,y:.1992,t:'Dark patch',k:'Shows in the 2016 and 2020 aerials. Water, dirt or an old repair?'}];
const FACTS=[['22 to 26 years old','Best estimate'],['About 25,700 sq ft','All sections'],['Ballasted EPDM','Best guess: rubber under loose stone'],['36 to 44 ft up','Main roof']];
const TYPES=['Drain','Standing water','Wall or edge','Unit label','Pipe or hatch','Stone or pavers','Old patch','Ceiling','Other'],LEVEL=['Looks fine','Not sure','Problem'];

let db,W,view='plan',cur=null,warned=false,inReport=false,Z={z:1,x:0,y:0,w:1,h:1,W:1,H:1};
const soon=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('storage is slow')),ms))]);
const openDb=()=>soon(new Promise((ok,no)=>{const r=indexedDB.open('roof-walk',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)};r.onerror=()=>no(r.error)}),2500);
const run=(st,m,f)=>new Promise((ok,no)=>{const t=db.transaction(st,m),r=f(t.objectStore(st));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const tx=async(...a)=>{let err;for(let n=0;n<4;n++){try{db??=await openDb();return await soon(run(...a),a[1]=='readonly'?4000:15000)}catch(e){err=e;if(e?.name=='QuotaExceededError')break;try{db?.close()}catch(x){}db=null;await new Promise(k=>setTimeout(k,200*(n+1)))}}throw err};
const put=(k,v)=>tx('kv','readwrite',s=>s.put(v,k)),get=k=>tx('kv','readonly',s=>s.get(k)),del=k=>tx('kv','readwrite',s=>s.delete(k));

const hash=()=>{const[n,...r]=location.hash.slice(1).split('&'),d=t=>{try{return decodeURIComponent(t)}catch(e){return t}};const v=k=>d((r.find(x=>x.startsWith(k+'='))||'').slice(k.length+1));return{name:d(n||''),with:v('with'),at:v('at')}};
const fresh=()=>({name:hash().name,with:hash().with,who:'',date:new Date().toLocaleDateString('en-US'),weather:'',items:[],checks:{},ask:{},sum:''});
let tm;function save(){clearTimeout(tm);tm=setTimeout(flush,250);later(4000)}
async function flush(){clearTimeout(tm);if(!W)return;try{await put('walk',W)}catch(e){if(!warned){warned=true;alert('This phone would not save the last change. It may be out of space.')}}}
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>document.hidden&&flush());
async function shrink(file,max){const u=URL.createObjectURL(file);try{const im=new Image();im.src=u;await im.decode();const k=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);const t=document.createElement('canvas'),q=Math.min(1,200/Math.max(c.width,c.height));t.width=Math.round(c.width*q);t.height=Math.round(c.height*q);t.getContext('2d').drawImage(c,0,0,t.width,t.height);return{full:c.toDataURL('image/jpeg',.8),thumb:t.toDataURL('image/jpeg',.7),w:c.width,h:c.height}}finally{URL.revokeObjectURL(u)}}

const blank=o=>({id:Date.now()+'-'+Math.random().toString(36).slice(2,7),type:'',level:'',note:'',photos:[],...o});
const isBad=i=>['Problem','Needs fixing','Urgent'].includes(i.level),used=i=>i.photos.length||i.note.trim()||i.level||(i.type&&!i.spot),spotItem=n=>W.items.find(i=>i.spot==n);
const others=()=>W.items.filter(i=>!i.spot),num=i=>i.spot||4+others().indexOf(i),title=i=>i.spot?SPOTS[i.spot-1].t:i.type||'Photo '+num(i),at=i=>i.spot?SPOTS[i.spot-1]:i;
const svg=p=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${p}</svg>`,CAM=svg('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/>'),X=svg('<path d="M6 6l12 12M18 6L6 18"/>');
async function addPhotos(files,item){let bad=0,made=[];for(const f of files){try{const p=await shrink(f,1600),id='p'+blank().id;await put(id,p.full);const it=item||blank();if(!W.items.includes(it))W.items.push(it);it.photos.push({id,thumb:p.thumb,w:p.w,h:p.h});made.push(it)}catch(e){console.error(e);bad++}}
await flush();later(300);if(bad)alert(bad+' photo'+(bad>1?'s':'')+' could not be added. Try again.');return made}
$('cam').onchange=$('lib').onchange=async e=>{const f=[...e.target.files];e.target.value='';if(!f.length)return;await addPhotos(f,cur);refresh();card()};

/* map: stays in place, drag or pinch to look closer, pins can be dragged */
function pins(){return SPOTS.map(p=>{const i=spotItem(p.n),d=i&&used(i);return`<button class="pin spot${d?' did':''}${i&&i==cur?' now':''}" style="left:${p.x*100}%;top:${p.y*100}%" data-spot=${p.n} aria-label="${p.n}, ${p.t}${d?', done':''}"><i>${d?'✓':p.n}</i></button>`}).join('')+others().map(i=>i.x!=null?`<button class="pin${i==cur?' now':''}" style="left:${i.x*100}%;top:${i.y*100}%" data-open="${i.id}" aria-label="Item ${num(i)}"><i>${num(i)}</i></button>`:'').join('')}
function fit(){const s=$('stage').getBoundingClientRect();Z.W=s.width;Z.H=s.height;Z.w=Math.min(s.width,s.height*1840/1190);Z.h=Z.w*1190/1840;$('world').style.width=Z.w+'px';$('world').style.height=Z.h+'px';apply()}
function apply(){const lim=(p,size,box)=>size<=box?(box-size)/2:Math.min(0,Math.max(box-size,p));Z.x=lim(Z.x,Z.w*Z.z,Z.W);Z.y=lim(Z.y,Z.h*Z.z,Z.H);const w=$('world');w.style.transform=`translate(${Z.x}px,${Z.y}px) scale(${Z.z})`;w.style.setProperty('--k',1/Z.z);$('zo').disabled=Z.z<=1.01;$('zi').disabled=Z.z>=5.99}
function zoom(z,cx=Z.W/2,cy=Z.H/2){z=Math.min(6,Math.max(1,z));Z.x=cx-(cx-Z.x)*z/Z.z;Z.y=cy-(cy-Z.y)*z/Z.z;Z.z=z;apply()}
const P=new Map();let g=null;
const stagePt=e=>{const r=$('stage').getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
const spotAt=([x,y])=>{const a=(x-Z.x)/(Z.w*Z.z),b=(y-Z.y)/(Z.h*Z.z);return a<0||b<0||a>1||b>1?null:{x:a,y:b}};
const pair=()=>{const[a,b]=[...P.values()];return{d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,c:[(a[0]+b[0])/2,(a[1]+b[1])/2]}};
$('stage').addEventListener('pointerdown',e=>{if(e.target.closest('.zoom'))return;const p=stagePt(e);P.set(e.pointerId,p);try{$('stage').setPointerCapture(e.pointerId)}catch(x){}
if(P.size==1){const b=e.target.closest('.pin');g={start:p,last:p,moved:false,pin:b,item:b?.dataset.open&&W.items.find(i=>i.id==b.dataset.open)}}else if(g){g.moved=true;g.item=null;g.pair=pair()}});
$('stage').addEventListener('pointermove',e=>{if(!P.has(e.pointerId)||!g)return;const p=stagePt(e);P.set(e.pointerId,p);
if(P.size>1){const n=pair();zoom(Z.z*n.d/g.pair.d,...g.pair.c);Z.x+=n.c[0]-g.pair.c[0];Z.y+=n.c[1]-g.pair.c[1];apply();g.pair=n;return}
if(!g.moved&&Math.hypot(p[0]-g.start[0],p[1]-g.start[1])<9)return;g.moved=true;
if(g.item){const q=spotAt(p);if(q){Object.assign(g.item,q);g.pin.style.left=q.x*100+'%';g.pin.style.top=q.y*100+'%'}}else{Z.x+=p[0]-g.last[0];Z.y+=p[1]-g.last[1];apply()}g.last=p});
const up=e=>{if(!P.delete(e.pointerId)||!g)return;if(P.size){g.last=[...P.values()][0];g.pair=null;return}const t=g;g=null;if(e.type=='pointercancel')return;if(t.moved){if(t.item)save();return}tapMap(t)};
$('stage').addEventListener('pointerup',up);$('stage').addEventListener('pointercancel',up);
$('stage').addEventListener('wheel',e=>{e.preventDefault();zoom(Z.z*Math.exp(-e.deltaY/300),...stagePt(e))},{passive:false});
function tapMap(t){if(t.pin)openPin(t.pin);else if(cur)leave()}
function openPin(b){const n=+b.dataset.spot;if(!n)return open_(W.items.find(i=>i.id==b.dataset.open));let i=spotItem(n);if(!i){i=blank({spot:n});W.items.push(i)}open_(i)}

/* every photo uploads by itself, and waits on the phone until there is signal */
const UP='https://wtzituxfsfmqkjjdsbkc.supabase.co/storage/v1/object/roof-walk/',KEY='sb_publishable_dThlcCYHvPwZTDnPFdUFRA_d03LZC6x';
let busyUp=false,again=false,upT=null,place=null;
const notes=()=>JSON.stringify({building:W.name,with:W.with,date:W.date,items:W.items.filter(used).map(i=>({n:num(i),what:title(i),level:i.level,note:i.note,x:at(i).x,y:at(i).y,photos:i.photos.map(p=>p.id)}))});
const waiting=()=>W.items.reduce((a,i)=>a+i.photos.filter(p=>!W.sent?.[p.id]).length,0);
async function folder(){if(place)return place;const h=hash();if(!h.at||!crypto.subtle)return null;const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(h.name+'|'+h.at));return place=[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,32)}
async function post(path,body,type){const c=new AbortController(),t=setTimeout(()=>c.abort(),60000);try{const r=await fetch(UP+path,{method:'POST',headers:{apikey:KEY,'content-type':type},body,signal:c.signal});if(r.ok)return;const e=await r.json().catch(()=>({}));if(r.status==409||e.statusCode=='409'||e.error=='Duplicate')return;throw Error('upload '+r.status+' '+(e.message||''))}finally{clearTimeout(t)}}
async function sync(){if(!W)return;if(busyUp){again=true;return}busyUp=true;clearTimeout(upT);let ok=true;
try{const f=await folder();if(f){W.phone??=(Math.random().toString(36).slice(2)+'0000000000').slice(0,10);W.sent??={};
for(const i of[...W.items])for(const p of[...i.photos]){if(W.sent[p.id])continue;const d=await get(p.id);if(!d)continue;await post(`${f}/${W.phone}/${p.id}.jpg`,await(await fetch(d)).blob(),'image/jpeg');W.sent[p.id]=1;await flush();status()}
const n=notes();if(n!=W.told&&W.items.some(used)){await post(`${f}/${W.phone}/notes-${Date.now()}.json`,n,'application/json');W.told=n;await flush()}}}catch(e){ok=false;console.warn(e.message)}
busyUp=false;status();if(again){again=false;later(1500)}else if(!ok)later(20000)}
const later=ms=>{clearTimeout(upT);upT=setTimeout(sync,ms)};
function status(){const e=$('up');if(!e||!W)return;const n=W.items.reduce((a,i)=>a+i.photos.length,0),w=waiting();e.hidden=!n||!hash().at;e.textContent=w?`${n-w} of ${n} photos uploaded${navigator.onLine?'':'. The rest go when you have signal'}`:n==1?'Photo uploaded':`All ${n} photos uploaded`;e.classList.toggle('ok',!w)}
addEventListener('online',()=>later(500));addEventListener('offline',status);document.addEventListener('visibilitychange',()=>{if(!document.hidden)later(500)});

/* the phone's own back button or swipe closes whatever is open */
const open=[];let leaving=false;
const enter=f=>{open.push(f);history.pushState({n:open.length},'')},leave=()=>{if(leaving||!open.length)return;leaving=true;history.back()};
addEventListener('popstate',()=>{leaving=false;open.pop()?.()});

/* photos pin themselves when the phone knows where it is on this roof */
const EDGE=[[.1667,.8859],[.0526,.3158],[.2797,.2078],[.28,.1243],[.4262,.1195],[.632,.0216],[.6702,.2123],[.8706,.1171],[.9148,.3382],[.7003,.4402],[.7354,.6155]],MW=92,MH=59.5;
let watch=null,fix=null;
function onRoof(c){const[la,lo]=hash().at.split(',').map(Number);if(!la||!lo||!(c.accuracy<=12))return null;const x=.5+(c.longitude-lo)*111320*Math.cos(la*Math.PI/180)/MW,y=.5-(c.latitude-la)*111132/MH;let inside=false,near=1e9;EDGE.forEach(([ax,ay],i)=>{const[bx,by]=EDGE[(i+1)%EDGE.length];if((ay>y)!=(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;const ux=(bx-ax)*MW,uy=(by-ay)*MH,px=(x-ax)*MW,py=(y-ay)*MH,t=Math.max(0,Math.min(1,(px*ux+py*uy)/(ux*ux+uy*uy)));near=Math.min(near,Math.hypot(px-t*ux,py-t*uy))});return inside||near<4?{x,y}:null}
function locate(){if(watch!=null||!navigator.geolocation||!hash().at)return;watch=navigator.geolocation.watchPosition(p=>{fix={c:p.coords,t:Date.now()};made.forEach(i=>{if(i.x==null&&Date.now()-i.t<6000)pinIt(i)})},()=>{},{enableHighAccuracy:true,maximumAge:3000,timeout:20000})}
function pinIt(i){const q=fix&&Date.now()-fix.t<8000&&onRoof(fix.c);if(q){Object.assign(i,q);save()}}
function unlocate(){if(watch!=null)navigator.geolocation.clearWatch(watch);watch=fix=null}

/* one screen */
function refresh(){W.items=W.items.filter(i=>i==cur||used(i));$('name').textContent=W.name||'Roof walk';$('mi').src=view=='plan'?'plan.jpg':'aerial.jpg';$('pins').innerHTML=pins();document.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v==view));
const n=W.items.reduce((a,i)=>a+i.photos.length,0);const its=W.items.filter(i=>used(i)).sort((a,b)=>num(a)-num(b));$('tray').hidden=!!cur;$('tray').innerHTML=its.length?`<div class=strip>${its.map(i=>`<button data-item="${i.id}" class="${isBad(i)?'bad':''}" aria-label="${esc(title(i))}">${i.photos[0]?`<img alt="" src="${i.photos[0].thumb}">`:`<em>${esc(i.type||i.level||'Note')}</em>`}<b class="${i.spot?'s':''}">${num(i)}</b></button>`).join('')}</div>`:'<p>Start with 1, 2 and 3. Tap a number to see what to check. For anything else, tap Take photos.</p>';
$('bar').hidden=!!cur;$('bar').innerHTML=`<button class=go data-a=shoot>${CAM}Take photos</button><button data-a=report>Report${n?`<small>${n} photo${n>1?'s':''}</small>`:''}</button>`;status();requestAnimationFrame(fit)}
const shots=i=>`<div class=shots><button class=add data-a=shoot>${CAM}${i.photos.length?'More':'Take photos'}</button>${i.photos.map((q,n)=>`<figure><img alt="Photo ${n+1}" src="${q.thumb}"><button data-dp=${n} aria-label="Remove photo ${n+1}">${X}</button></figure>`).join('')}<button class=add2 data-a=lib>From my<br>photos</button></div>`;
function card(){const c=$('card'),i=cur;c.hidden=!i;if(!i){c.innerHTML='';room();return}const p=i.spot&&SPOTS[i.spot-1];
c.innerHTML=`<div class=ct><h2><b class="${p?'s':''}">${num(i)}</b>${p?p.t:esc(i.type||'What is it?')}</h2><button class=x data-a=done aria-label="Close">${X}</button></div>${p?`<p>${p.k}</p>`:`<div class=pick>${TYPES.map(t=>`<button data-ty="${t}" class="${i.type==t?'on':''}">${t}</button>`).join('')}</div>`}
${shots(i)}<div class=three>${LEVEL.map(t=>`<button data-lv="${t}" class="${i.level==t?'on '+t.split(' ')[0]:''}">${t}</button>`).join('')}</div><textarea data-n rows=1 aria-label="Note" placeholder="Add a note (optional)">${esc(i.note)}</textarea>${used(i)?`<button class=del data-a=rm>${p?'Clear this spot':'Delete'}</button>`:''}`}
function room(){const c=$('card'),up=!c.hidden,side=matchMedia('(orientation:landscape) and (max-height:520px)').matches,a=$('app').style;a.paddingBottom=up&&!side?Math.min(c.offsetHeight+14,innerHeight-230)+'px':'';a.paddingRight=up&&side?c.offsetWidth+14+'px':''}
new ResizeObserver(room).observe($('card'));
function open_(i){if(!cur)enter(close_);cur=i;refresh();card()}
function close_(){cur=null;card();save();refresh()}

/* camera that stays open: one tap saves, keep shooting */
let noCam=false,stream=null,shotN=0,made=[],busy=false;
async function shoot(){shotN=0;made=[];if(noCam||!navigator.mediaDevices?.getUserMedia)return $('cam').click();$('nocam').hidden=true;
$('camera').hidden=false;enter(closeCam);$('camwhat').textContent=cur?title(cur):'Take as many as you need';$('labels').innerHTML='';$('last').innerHTML='';$('last').hidden=true;$('shut').disabled=true;
try{await start()}catch(e){console.warn(e.name);endCam();noCam=true;$('nocam').hidden=false}}
async function start(){endCam();const st=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}}});if($('camera').hidden){st.getTracks().forEach(t=>t.stop());return}stream=st;const v=$('vid');v.srcObject=st;v.play().catch(()=>{});if(!v.videoWidth)await new Promise(k=>{v.onloadeddata=k;setTimeout(k,4000)});$('shut').disabled=false;if(!cur)locate()}
function endCam(){stream?.getTracks().forEach(t=>t.stop());stream=null;$('vid').srcObject=null}
document.addEventListener('visibilitychange',()=>{if($('camera').hidden)return;if(document.hidden)endCam();else start().catch(()=>leave())});
async function snap(){const v=$('vid');if(busy||!v.videoWidth)return;busy=true;$('camera').classList.add('flash');setTimeout(()=>$('camera').classList.remove('flash'),140);
try{const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);const b=await new Promise((ok,no)=>c.toBlob(x=>x?ok(x):no(Error('no picture')),'image/jpeg',.92)),[i]=await addPhotos([b],cur);if(i){shotN++;if(!cur){i.t=Date.now();made.push(i);pinIt(i)}$('last').hidden=false;$('last').innerHTML=`<img alt="" src="${i.photos.at(-1).thumb}"><b>${shotN} saved</b>`;labels()}}catch(e){alert('That photo was not saved. Try again.')}busy=false}
function labels(){const i=made.at(-1);$('labels').innerHTML=i?TYPES.map(t=>`<button data-lab="${t}" class="${i.type==t?'on':''}">${t}</button>`).join(''):''}
function closeCam(){endCam();unlocate();$('camera').hidden=true;refresh();card()}

/* the report: the prep sheet with your photos in it. Read it, send it, go back. */
const slot=(i,p)=>`<section class=rs><div class=rh><b class="${p?'s':''}">${p?p.n:num(i)}</b><span><strong>${esc(p?p.t:title(i))}</strong>${i?.level?`<em class="${i.level.split(' ')[0]}">${esc(i.level)}</em>`:''}${i?.note?`<small>${esc(i.note)}</small>`:p&&!(i&&used(i))?'<small>Not checked yet</small>':''}</span></div>${i?.photos.length?`<div class=rp>${i.photos.map(q=>`<img alt="" data-full="${q.id}" src="${q.thumb}">`).join('')}</div>`:''}</section>`;
function drawReport(){const r=$('rbody'),o=others().filter(used);r.innerHTML=`<div class=rt><h1>Roof report</h1><p>${esc(W.name||'')}${W.name?', ':''}${esc(W.date)}${W.with?'. With '+esc(W.with):''}</p></div>
<div class=facts>${FACTS.map(([a,b])=>`<div><b>${a}</b>${b}</div>`).join('')}</div><div class=rmap><img alt="Roof diagram" src="plan.jpg"><div class=rpins>${pins().replace(/<button/g,'<span').replace(/<\/button/g,'</span').replace(/ data-(spot|open)=("[^"]*"|\d+)/g,'')}</div></div><img class=wide alt="Legend for the roof diagram" src="leg.jpg">
<h2>Check first</h2>${SPOTS.map(p=>slot(spotItem(p.n),p)).join('')}${o.length?'<h2>More from the roof</h2>':''}${o.map(i=>slot(i)).join('')}
<h2>Roof age</h2><img class=wide alt="2000 and 2004 aerials. Pavers appear by 2004, so the roof was likely replaced between those years." src="age.jpg">`;
r.querySelectorAll('[data-full]').forEach(async e=>{const d=await get(e.dataset.full).catch(()=>0);if(d)e.src=d})}
document.addEventListener('input',e=>{const d=e.target.dataset;if('n'in d&&cur)cur.note=e.target.value;else return;save()});
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
if(b.closest('#stage')&&b.classList.contains('pin')){if(e.detail==0)openPin(b);return}
if(d.item)open_(W.items.find(i=>i.id==d.item));else if(d.spot)openPin(b);
else if(d.v){view=d.v;refresh()}else if(d.lv){cur.level=cur.level==d.lv?'':d.lv;save();refresh();card()}else if(d.ty){cur.type=cur.type==d.ty?'':d.ty;save();const s=b.parentNode.scrollLeft;refresh();card();$('card').querySelector('.pick').scrollLeft=s}
else if(d.lab){const i=made.at(-1);i.type=i.type==d.lab?'':d.lab;save();const s=$('labels').scrollLeft;labels();$('labels').scrollLeft=s}
else if(d.dp){if(confirm('Remove this photo?')){const[p]=cur.photos.splice(+d.dp,1);await flush();await del(p.id);later(4000);refresh();card()}}
else if(d.a)await A[d.a]()});
const A={shoot,native:()=>{open.pop()?.();$('cam').click()},snap,camdone:leave,lib:()=>$('lib').click(),done:leave,zi:()=>zoom(Z.z*1.7),zo:()=>zoom(Z.z/1.7),all:()=>zoom(1),
report:()=>{inReport=true;$('report').hidden=false;enter(()=>{inReport=false;$('report').hidden=true;refresh()});drawReport();$('rbody').scrollTop=0},back:leave,
rm:async()=>{if(!confirm('Delete this and its photos?'))return;const i=cur;W.items.splice(W.items.indexOf(i),1);await flush();for(const p of i.photos)await del(p.id);later(4000);leave()},
};
addEventListener('resize',()=>{room();fit()});
history.replaceState(null,'');$('name').textContent=hash().name||'Roof walk';
(async()=>{W=await get('walk')||fresh();
const h=hash();if(h.name)W.name=h.name;if(h.with)W.with=h.with;if(W.map){W.map=0;W.items.forEach(i=>{delete i.x;delete i.y})}W.items=W.items.filter(used);W.items.forEach(i=>{if(i.level=='Just a record')i.level='';if(i.level=='Keep an eye on')i.level='Not sure'});
refresh();later(800);new ResizeObserver(()=>fit()).observe($('stage'));navigator.storage?.persist?.();if('serviceWorker'in navigator&&location.protocol=='https:')navigator.serviceWorker.register('sw.js')})().catch(e=>{console.error(e);$('tray').innerHTML='<p><b>Your saved photos did not load.</b> They are still on this phone.</p>';$('bar').innerHTML='<button class=go id=again>Try again</button>';$('again').onclick=()=>location.reload()});
