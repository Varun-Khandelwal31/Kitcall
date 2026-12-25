import {get,put,del} from '@vercel/blob'
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {OAuth2Client} from 'google-auth-library'
const random=()=>randomBytes(24).toString('hex')
const hash=s=>createHash('sha256').update(s).digest('hex')
const derive=(p,s)=>promisify(scrypt)(p,s,64,{N:32768,r:8,p:3,maxmem:67108864})
const access='private'
async function read(path){
 const r=await get(path,{access,useCache:false})
 if(!r)return null
 return {data:JSON.parse(await new Response(r.stream).text()),tag:r.blob.etag}
}
const write=(path,data,tag)=>put(path,JSON.stringify(data),{access,addRandomSuffix:false,...(tag?{ifMatch:tag,allowOverwrite:true}:{})})
const hits=new Map()
const str=(s,n)=>typeof s==='string'&&s.length<=n&&!/[\x00-\x1f]/.test(s)
const valid=r=>r&&str(r.name,28)&&str(r.num,3)&&/^\d*$/.test(r.num)&&['','XS','S','M','L','XL','XXL','3XL','4XL'].includes(r.size)
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const fail=(m,status=400)=>res.status(status).json({error:m})
 const send=x=>res.status(200).json(x)
 const google=process.env.GOOGLE_CLIENT_ID||''
 const token=req.headers.cookie?.match(/(?:^|; *)kc=([a-f0-9]{48})(?:;|$)/)?.[1]
 const session=t=>'sessions/'+hash(t)+'.json'
 const cookie=(t,age)=>res.setHeader('Set-Cookie','kc='+t+'; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age='+age)
 try{
 const current=token?(await read(session(token)))?.data:null
 const user=current?.until>Date.now()?current:null
 if(req.method==='GET')return send({email:user?.email,google})
 if(req.method!=='POST'||req.headers['x-kitcall']!=='1'||!req.headers['content-type']?.startsWith('application/json')||!req.body||JSON.stringify(req.body).length>50000)return fail('Invalid request')
 const {act,password,order,key,index,rev}=req.body
 if(act==='logout'){if(token)await del(session(token));cookie('',0);return send({})}
 if(['login','signup','google'].includes(act)){
 const ip=req.headers['x-real-ip']||'local'
 const now=Date.now(), prior=(hits.get(ip)||[]).filter(t=>now-t<60000)
 if(prior.length>=10)return fail('Please wait one minute.',429)
 if(hits.size>5000)hits.clear()
 hits.set(ip,[...prior,now])
 let email=String(req.body.email||'').trim().toLowerCase(),id
 if(act==='google'){
 if(!google)return fail('Google is unavailable.')
 let payload
 try{payload=(await new OAuth2Client(google).verifyIdToken({idToken:req.body.credential,audience:google})).getPayload()}catch{return fail('Google sign-in failed.')}
 if(!payload.email_verified)return fail('Verify your Google account.')
 email=payload.email;id=hash('google:'+payload.sub)
 }else{
 if(!str(email,254)||!/^\S+@[^@\s]+\.\S+$/.test(email)||!str(password,128)||password.length<12)return fail('Use an email and a password of 12–128 characters.')
 id=hash('email:'+email)
 const path='accounts/'+id+'.json'
 const stored=(await read(path))?.data,salt=stored?.salt||random(),digest=await derive(password,salt)
 if(act==='signup'){
 if(stored)return fail('Account unavailable. Try signing in.')
 await write(path,{salt,digest:digest.toString('hex')})
 }else if(!stored||!timingSafeEqual(digest,Buffer.from(stored.digest,'hex')))return fail('Incorrect email or password.',401)
 }
 const t=random()
 await write(session(t),{id,email,until:now+604800000})
 cookie(t,604800);return send({email})
 }
 const shared=['view','confirm'].includes(act)
 if(!shared&&!user)return fail('Sign in to save orders.',401)
 const id=shared?key:user.id
 if(!/^[a-f0-9]{64}$/.test(id))return fail('Invalid link.')
 const path='teams/'+id+'.json',old=await read(path)
 const data=old?.data||{orders:[]}
 const pos=data.orders.findIndex(o=>o.id===req.body.id),o=data.orders[pos]
 if(shared){
 const row=o?.rows.find(r=>r.code===req.body.code&&r.code)
 if(!row||o.expires<Date.now())return fail('Link expired or removed.',404)
 if(act==='view')return send({title:o.title,name:row.name,num:row.num,size:row.size,confirmed:row.confirmed,rev:o.rev})
 if(row.confirmed)return send({ok:true})
 if(!valid(row)||!row.num||!row.size||!row.name.trim()||o.rows.some(x=>x!==row&&x.num&&+x.num===+row.num))return fail('Order changed. Refresh your link.',409)
 row.confirmed=true;o.rev++;try{await write(path,data,old.tag)}catch(e){
 if((req.retryCount||0)<3){await new Promise(r=>setTimeout(r,150+Math.random()*300));req.retryCount=(req.retryCount||0)+1;return handler(req,res)}
 throw e
 }
 return send({ok:true})
 }
 if(act==='list')return send({orders:data.orders,key:id})
 if(o&&o.rev!==rev)return fail('Order changed. Reopen it from Saved orders.',409)
 if(act==='delete'&&o)data.orders.splice(pos,1)
 else if(act==='save'){
 if(!order||!str(order.title,60)||!order.title.trim()||!Number.isInteger(order.price)||order.price<0||order.price>100000||!Array.isArray(order.rows)||order.rows.length>150||!order.rows.every(valid))return fail('Check title, price and player fields. Limit 150 players.')
 if(!o&&(req.body.id||data.orders.length>=20))return fail('Cannot create order. Limit 20 orders.')
 const rows=order.rows.map(r=>{
 const prev=o?.rows.find(x=>x.code===r.code)
 const same=prev&&['name','size','num'].every(k=>r[k]===prev[k])&&o.title===order.title&&o.expires>Date.now()
 return {name:r.name,num:r.num,size:r.size,paid:!!r.paid,code:same?prev.code:random(),confirmed:!!(same&&prev.confirmed)}
 })
 if(new Set(rows.map(x=>x.code)).size!==rows.length)return fail('Duplicate player.')
 const next={id:o?.id||random(),title:order.title,price:order.price,rev:(o?.rev||0)+1,expires:Date.now()+14*86400000,rows}
 if(o)data.orders[pos]=next;else data.orders.unshift(next)
 }else return fail('Unknown order.')
 await write(path,data,old?.tag);return send({orders:data.orders,key:id})
 }catch(e){console.error(e.name);return fail('Could not sync. Check your connection and reopen the saved order.',503)}
}
