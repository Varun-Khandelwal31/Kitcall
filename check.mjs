import {copyFileSync} from 'node:fs'
copyFileSync('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2','public/anton.woff2')
copyFileSync('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','public/sans.woff2')
copyFileSync('node_modules/@fontsource/anton/LICENSE','public/anton-license.txt')
copyFileSync('node_modules/@fontsource-variable/dm-sans/LICENSE','public/sans-license.txt')
import chrome from '@sparticuz/chromium'
import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import handler from './api/team.js'
import {del} from '@vercel/blob'
import {randomUUID,createHash} from 'node:crypto'
const server=createServer(async(req,res)=>{
 if(req.url==='/api/team'){
 let body='';for await(const part of req)body+=part
 req.body=body?JSON.parse(body):{}
 res.status=n=>{res.statusCode=n;return res}
 res.json=x=>res.end(JSON.stringify(x))
 return handler(req,res)
 }
 const file=req.url==='/'?'/index.html':req.url
 try{const buf=readFileSync('public'+file);res.setHeader('Content-Type',({'html':'text/html','js':'application/javascript','css':'text/css','webp':'image/webp','woff2':'font/woff2'})[file.split('.').pop()]);res.end(buf)}catch{res.writeHead(404);res.end()}
})
server.listen(0,'127.0.0.1')
await new Promise(r=>server.once('listening',r))
const site='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),headless:true})
const hash=x=>createHash('sha256').update(x).digest('hex')
const email=randomUUID()+'@example.invalid',password=randomUUID(),id=hash('email:'+email)
try{
 const p=await browser.newPage()
 p.setDefaultTimeout(7000)
 p.on('pageerror',e=>console.error('JS ERROR',e.message))
 await p.route('https://**',r=>r.abort())
 for(const width of [1440,390]){
 await p.setViewportSize({width,height:860})
 await p.goto(site)
 assert(await p.evaluate(()=>document.querySelector('img').naturalWidth>0))
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(850)
 await p.screenshot({path:'public/preview-'+width+'.jpg',quality:85})
 console.log('Viewport',width,await p.evaluate(()=>document.body.scrollWidth))
 await p.click('.buttons button:nth-child(2)')
 await p.waitForSelector('#rows tr')
 assert.equal(await p.locator('#rows tr').count(),6)
 assert(await p.isDisabled('#csv'))
 await p.locator('.num').nth(1).fill('12')
 assert(await p.isEnabled('#csv'))
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#csv')])
 assert(readFileSync(await file.path(),'utf8').includes('"ARYA","18","M"'))
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('Roster checks passed',width)
 await p.evaluate(()=>window.onbeforeunload=null)
 }
 await p.click('#save')
 await p.fill('[name=email]',email)
 await p.fill('[name=password]',password)
 await p.click('#auth button')
 await p.waitForSelector('#modal',{state:'hidden',timeout:15000}).catch(async e=>{console.log(await p.innerText('#error'));throw e})
 console.log('Signup passed')
 await p.click('#save')
 await p.waitForFunction(()=>document.querySelector('#sync').textContent.includes('v1'),null,{timeout:15000})
 const call=(act,args={})=>p.evaluate(async x=>await api(x),{act,...args})
 const d=await call('list'),o=d.orders[0]
 const ref={id:o.id,key:d.key,code:o.rows[0].code}
 assert.equal((await call('view',ref)).name,'MEHRA')
 await Promise.all([call('confirm',{...ref,rev:1}),call('confirm',{...ref,code:o.rows[1].code,rev:1})])
 const updated=(await call('list')).orders[0]
 assert(updated.rows[0].confirmed&&updated.rows[1].confirmed)
 await assert.rejects(call('save',{order:o,id:o.id,rev:1}))
 console.log('Parallel approvals and stale edit checks passed')
 assert((await call('list')).orders[0].rows[0].confirmed)
 await call('logout')
 await assert.rejects(call('list'))
 await call('login',{email,password})
 updated.rows[0].num='42'
 const edited=(await call('save',{order:updated,id:o.id,rev:3})).orders[0]
 assert(!edited.rows[0].confirmed)
 await assert.rejects(call('view',ref))
 await call('delete',{id:o.id,rev:4})
 await call('logout')
 console.log('Cloud workflow passed')
}finally{await browser.close();server.close();await del(['accounts/'+id+'.json','teams/'+id+'.json'])}
