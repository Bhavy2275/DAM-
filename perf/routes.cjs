// Serve a built SPA through interception only. No real API or external traffic.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const req = require('node:module').createRequire(require.resolve('../server/package.json'))
const puppeteer=req('puppeteer')
async function run(){
  const browser=await puppeteer.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--disable-background-networking']})
  try{
    const page=await browser.newPage()
    const errors=[],seen=[]
    page.on('pageerror',e=>errors.push(e.name))
    await page.setRequestInterception(true)
    page.on('request',r=>{
      const u=new URL(r.url())
      if(u.origin!=='http://127.0.0.1:55439')return r.abort()
      const p=u.pathname
      seen.push(p)
      if(p.startsWith('/api/')){
        const body=p==='/api/auth/me'?{user:{role:'ADMIN',name:'Test',id:'demo'}}:
          p==='/api/settings'?{}:p==='/api/quotations'?[{id:'q1',quoteNumber:'TEST001',status:'DRAFT',client:{fullName:'Example'},createdAt:'2025-01-01',grandTotal:0}]:[]
        return r.respond({contentType:'application/json',body:JSON.stringify(body)})
      }
      const file=p.startsWith('/assets/')?path.basename(p):null
      const target=path.join(__dirname,'../client/dist',file?'assets/'+file:'index.html')
      if(!fs.existsSync(target))return r.abort()
      return r.respond({contentType:file?(file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'image/png'):'text/html',body:fs.readFileSync(target)})
    })
    for(const [url,expected] of [['/quotations','TEST001'],['/settings','Company Info'],['/quotations/new','Client']]){
      seen.length=0
      await page.goto('http://127.0.0.1:55439'+url,{waitUntil:'networkidle0'})
      assert((await page.evaluate(()=>document.body.innerText)).includes(expected),url)
      if(url==='/quotations')assert.equal(seen.filter(p=>p==='/api/quotations/recalculate-all').length,1)
      console.log(url,seen.filter(p=>p.endsWith('.js')),errors)
      assert.equal(errors.length,0)
    }
  }finally{await browser.close()}
}
run()
