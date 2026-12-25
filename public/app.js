const $=id=>document.getElementById(id),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let email,google,order,orders=[],key,dirty=false,notes=[],timer
const sample='Mehra: L #07\nDev M 7\nArya: S #18\nKiara XL 23\nArya: actually M\nRohan L 10\nZoya XS #05'
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4000)}
function modal(s){$('panel').innerHTML=s+'<p class=bad id=error role=alert></p>';if(!$('modal').open)$('modal').showModal()}
async function api(data){
 const r=await fetch('/api/team',data?{method:'POST',headers:{'Content-Type':'application/json','X-Kitcall':'1'},body:JSON.stringify(data)}:{})
 const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d
}
function error(e){if($('modal').open)$('error').textContent=e.message;else toast(e.message)}
function session(d){email=d.email;$('account').textContent=email?'My account':'Sign in';$('start').textContent=email?'Saved orders ↗':'Get started ↗'}
api().then(d=>{google=d.google;session(d)}).catch(()=>toast('Account service unavailable. Guest mode is available.'))
$('account').onclick=()=>email?modal('<small>MY ACCOUNT</small><h3>'+esc(email)+'</h3><button onclick="saved()">Saved orders</button> <button onclick="logout()">Sign out</button>'):login(false)
$('start').onclick=()=>email?saved():login(true)
function login(signup){
 modal('<small>KITCALL / STUDIO</small><h3>'+(signup?'Create account':'Welcome back')+'</h3><form id=auth><label>Email<input name=email required type=email autocomplete=email maxlength=254></label><label>Password<input name=password type=password required minlength=12 maxlength=128 autocomplete='+(signup?'new-password':'current-password')+'></label><p>12–128 characters. Password recovery is unavailable during the pilot.</p><button class=blue>'+(signup?'Create account':'Sign in')+'</button></form><button class=bare onclick="login('+!signup+')">'+(signup?'Already registered? Sign in':'New here? Create account')+'</button><div id=g></div>')
 $('auth').onsubmit=e=>{e.preventDefault();authenticate({act:signup?'signup':'login',...Object.fromEntries(new FormData(e.target))})}
 if(google){
 const init=()=>{window.google.accounts.id.initialize({client_id:google,callback:x=>authenticate({act:'google',credential:x.credential})});window.google.accounts.id.renderButton($('g'),{theme:'outline',size:'large'})}
 if(window.google)init();else{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=init;document.head.append(s)}
 }
}
async function authenticate(d){try{session(await api(d));$('modal').close();if(!order)await saved();else toast('Signed in. Save your draft when ready.')}catch(e){error(e)}}
async function logout(){if(!discard())return;try{await api({act:'logout'});dirty=false;location.replace('/');location.reload()}catch(e){error(e)}}
function discard(){return !dirty||confirm('Discard unsaved roster changes?')}
function assign(d){key=d.key;orders=d.orders}
async function saved(){
 if(!email)return login(false)
 try{assign(await api({act:'list'}));modal('<small>CLOUD WORKSPACE</small><h3>Saved orders</h3>'+orders.map((o,i)=>'<div><button onclick="openOrder('+i+')">'+esc(o.title)+' · '+o.rows.length+'</button> <button class=bare onclick="removeOrder('+i+')">Delete</button></div>').join('')+(orders.length?'':'<p>Your saved orders will appear here.</p>')+'<hr><button class=blue onclick="fresh()">New order ↗</button> <button onclick="demo()">Sample team</button>')}catch(e){error(e)}
}
function openOrder(i){if(discard()){order=structuredClone(orders[i]);dirty=false;notes=[];studio()}}
async function removeOrder(i){const o=orders[i];if(!confirm('Delete this order and revoke all its links?'))return
 try{await api({act:'delete',id:o.id,rev:o.rev});if(o.id===order?.id){order=null;dirty=false;$('work').innerHTML='';location.hash=''}await saved()}catch(e){error(e)}}
function fresh(text=''){if(!discard())return;order={title:text?'Falcons FC':'New team',price:499,rows:[]};dirty=false;notes=[];studio();$('chat').value=text;if(text)extract()}
function demo(){fresh(sample)}
function studio(){$('modal').close();if(location.hash!=='#studio')history.pushState(null,'','#studio');route();scrollTo(0,0)}
function route(){
 const h=location.hash
 const active=h==='#studio'||h.startsWith('#proof/')
 $('home').hidden=active;$('work').hidden=!active
 if(h==='#studio'){if(!order){order={title:'New team',price:499,rows:[]}}render()}
 else if(active)proof(h)
 else if(['#how','#faq'].includes(h))$(h.slice(1)).scrollIntoView()
 else scrollTo(0,0)
}
window.onhashchange=route
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
function touch(){dirty=true;$('sync').textContent='Unsaved changes';stats()}
function render(){
 $('work').innerHTML='<small>ORDER STUDIO / INDIA · INR</small><h3 class=paper id=paper></h3><div class=row><h2>TEAM ROSTER</h2><small class=push id=sync>'+(dirty?'Unsaved changes':order.id?'Saved · v'+order.rev:'Local draft')+'</small><button onclick="saved()">Saved orders</button><button class=blue id=save onclick="persist()">Save order ↗</button></div><div class=layout><aside class=box><h3>Order details</h3><label>Team or event<input maxlength=60 id=title></label><label>Price per kit (₹)<input type=number id=price min=0 max=100000></label><hr><h3>Import messages</h3><p>Paste one request per line. Review suggested edits. Use print names only.</p><textarea id=chat rows=7 maxlength=20000 placeholder="Mehra: L #07&#10;Arya M 18"></textarea><button class=dark onclick="extract()">Add to roster</button> <button class=bare onclick="demo()">Sample</button><div id=notes></div></aside><section class=box><div class=row><h3 id=count></h3><button class=push onclick="add()">+ Player</button></div><div class=notice id=totals></div><div class=scroll><table><thead><tr><th>Print name</th><th>Number</th><th>Size</th><th>Paid</th><th>Check</th><th>Proof</th><th></th></tr></thead><tbody id=rows></tbody></table></div><div class=no><p id=guide></p><div class=row><button id=csv class=dark onclick="csv()">Printer CSV ↓</button><button id=print onclick="print()">Print / PDF</button><button onclick="remind()">Copy reminder</button></div><p>Paid is a manual record. Save to get individual approval links. Reopen Saved orders to refresh confirmations.</p></div></section></div>'
 for(const k of ['title','price']){$(k).value=order[k];$(k).oninput=()=>{order[k]=k==='price'?$(k).valueAsNumber:$(k).value;if(k==='title')order.rows.forEach(r=>r.confirmed=false);touch()}}
 draw()
}
function extract(){
 const a=parse($('chat').value)
 if(a.rows.length+order.rows.length>150)return toast('Limit 150 players')
 notes=a.notes;order.rows.push(...a.rows);draw();if(a.rows.length){touch();$('chat').value=''}else toast('No rows found. Try Mehra L 07.')
}
function add(){if(order.rows.length>=150)return toast('Limit 150 players');order.rows.push({name:'',size:'',num:'',paid:false});draw();touch();$('rows').lastChild.querySelector('input').focus()}
function drop(i){order.rows.splice(i,1);draw();touch()}
function draw(){
 $('notes').innerHTML=notes.map(n=>'<p class=bad>'+esc(n)+'</p>').join('')
 $('rows').innerHTML=order.rows.map((r,i)=>'<tr><td><input type=text aria-label="Name" maxlength=28 value="'+esc(r.name)+'"></td><td><input class=num aria-label="Number" inputmode=numeric maxlength=3 value="'+r.num+'"></td><td><select aria-label="Size">'+sizes.map(s=>'<option value="'+s+'" '+(r.size===s?'selected':'')+'>'+(s||'—')+'</option>').join('')+'</select></td><td><input type=checkbox aria-label="Paid" '+(r.paid?'checked':'')+'></td><td><span class=status></span></td><td><button onclick="link('+i+')">Link</button></td><td><button class=bare aria-label="Remove" onclick="drop('+i+')">×</button></td></tr>').join('')
 Array.from($('rows').children).forEach((tr,i)=>tr.querySelectorAll('input,select').forEach((el,j)=>el.oninput=()=>{
 if(j===1)el.value=el.value.replace(/\D/g,'')
 const r=order.rows[i];r[['name','num','size','paid'][j]]=j===3?el.checked:el.value;if(j!==3)r.confirmed=false;touch()
 }))
 stats()
}
function stats(){
 $('paper').textContent=order.title;const rs=order.rows;let errors=0,confirmed=0,paid=0
 rs.forEach((r,i)=>{const t=$('rows').children[i],bad=issue(r,rs),s=t.querySelector('span')
 s.textContent=bad||(r.confirmed?'Confirmed':'Pending');s.className='status '+(bad?'warn':'')
 t.querySelector('button').disabled=!!bad||dirty||!r.code
 if(bad)errors++;if(r.confirmed)confirmed++;if(r.paid)paid++})
 $('count').textContent=rs.length+' players · '+errors+' flagged'
 $('totals').textContent=sizes.filter(s=>s&&rs.some(r=>r.size===s)).map(s=>s+' × '+rs.filter(r=>r.size===s).length).join('   /   ')||'Paste a roster or add a player to begin.'
 $('guide').textContent=confirmed+' confirmed · '+paid+' paid · ₹'+((rs.length-paid)*(order.price||0)).toLocaleString('en-IN')+' outstanding. '+(errors?'Resolve flagged rows to export.':'Verify all pending names before printing.')
 $('csv').disabled=$('print').disabled=!!errors||!rs.length
}
async function persist(){
 if(!email)return login(true)
 const draft=order,copy=JSON.stringify(order)
 $('save').disabled=true
 try{const d=await api({act:'save',order,id:order.id,rev:order.rev});assign(d)
 if(order!==draft||copy!==JSON.stringify(order))return toast('Earlier draft saved. Reopen saved orders before editing.')
 order=structuredClone(orders.find(x=>x.id===order.id)||orders[0]);dirty=false;render();toast('Saved. Share a player link to confirm.')}catch(e){error(e)}finally{if($('save'))$('save').disabled=false}
}
function clip(t){navigator.clipboard.writeText(t).then(()=>toast('Copied')).catch(()=>prompt('Copy this text',t))}
function link(i){const r=order.rows[i];clip(location.origin+'/#proof/'+key+'/'+order.id+'/'+r.code)}
function remind(){clip(order.title+' — please confirm jersey name, size and number. Send corrections before printing. Price per kit ₹'+order.price+'.')}
async function proof(h){
 $('work').textContent='Checking your link…'
 const [,key,id,code]=h.split('/')
 try{const r=await api({act:'view',key,id,code});if(location.hash!==h)return
 $('work').innerHTML='<section class="box proof"><small>PRINT APPROVAL</small><h3>'+esc(r.title)+'</h3><hr><h2>'+esc(r.name)+'</h2><b>'+r.num+'</b><h3>Size '+r.size+'</h3><p>Check spelling, number and size. If anything is wrong, contact your organiser before confirming.</p><button id=ok class=blue>Confirm my print</button></section>'
 const btn=$('ok');function done(){btn.disabled=true;btn.textContent='✓ Confirmed'}if(r.confirmed)done()
 btn.onclick=async()=>{try{await api({act:'confirm',key,id,code,rev:r.rev});done()}catch(e){error(e)}}
 }catch{$('work').textContent='Cannot open this proof. Ask the organiser for a fresh link.'}
}
function csv(){
 const rows=[['Print name','Number','Size'],...order.rows.map(r=>[r.name,r.num,r.size])]
 const data=rows.map(row=>row.map(s=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+data],{type:'text/csv'}));a.download='kitcall-print.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function preview(){const n=$('pick').value.replace(/\D/g,'');$('pick').value=n;$('player').textContent=n||'—';$('out').textContent=!n?'Enter a number':+n===7?'Duplicate number · 7 and 07 match':'✓ Both numbers are unique'}
$('pick').oninput=preview;preview()
document.querySelector('.tape div').textContent='✳　 PLAYER PROOFS　　 ✳　 DUPLICATE CHECKS　　 ✳　 PRINT LISTS　　 ✳　 SIZE TOTALS　　 '.repeat(6)
const art=document.querySelector('.art')
art.onpointermove=e=>{art.style.setProperty('--yaw',((e.clientX-art.getBoundingClientRect().left)/art.offsetWidth-.5)*32+'deg');art.style.setProperty('--pitch',((e.clientY-art.getBoundingClientRect().top)/art.offsetHeight-.5)*-25+'deg')}
art.onpointerleave=()=>{art.style.setProperty('--yaw','0deg');art.style.setProperty('--pitch','0deg')}
route()
