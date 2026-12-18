// Run only in the isolated copy created by run.ps1.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { createHash, randomUUID } = require('node:crypto')
const { createRequire } = require('node:module')
const req = createRequire(require.resolve('../server/package.json'))
const hash = b => createHash('sha256').update(b).digest('hex')
const url = new URL(process.env.DATABASE_URL)
assert.equal(url.host, '127.0.0.1:55438')
assert.equal(url.pathname, '/postgres')
assert.equal(url.search, '')
assert(!fs.existsSync('.env'))
process.env.JWT_SECRET = randomUUID()
const { PrismaClient } = req('@prisma/client')
const p = new PrismaClient({log:[{emit:'event',level:'query'}]})
let queries = []
p.$on('query', e => queries.push([e.query, JSON.parse(e.params)]))
const paths = ['products','products?search=P1999','clients','clients?search=499','quotations','dashboard/stats','quotations/q1']
async function main() {
  assert.equal((await p.user.findUnique({where:{id:'demo'}}))?.email,'demo@example.invalid')
  assert.deepEqual(await Promise.all(['product','client','quotation','quotationItem','itemRecommendation'].map(k=>p[k].count())),[2000,500,1000,10000,10000])
  req('./lib/prisma')
  require.cache[req.resolve('./lib/prisma')].exports = p
  const express = req('express'), app = express()
  app.use(req('cookie-parser')())
  for (const r of ['products','clients','dashboard','quotations']) app.use('/'+r,req('./routes/'+r))
  const server = app.listen(0,'127.0.0.1')
  await require('events').once(server,'listening')
  const base = 'http://127.0.0.1:'+server.address().port+'/'
  const token = req('jsonwebtoken').sign({id:'demo'},process.env.JWT_SECRET,{expiresIn:'5m'})
  const headers = {Authorization:'Bearer '+token}
  const data = {}, plans = [], times = {}
  async function read(path, warm) {
    queries = []
    const start = performance.now()
    const res = await fetch(base+path,{headers})
    const b = Buffer.from(await res.arrayBuffer())
    const ms = performance.now()-start
    assert.equal(res.status,200)
    if (!warm) { times[path].push(ms); return }
    times[path]=[]
    const rows = JSON.parse(b)
    data[path]={bytes:b.length,queries:queries.length,sha256:hash(b)}
    if (Array.isArray(rows)) data[path].rows=rows.length
    const captured = queries
    if(path.includes('search=') || path==='quotations/q1') {
      for (const [sql,args] of captured.filter(([sql])=>/^SELECT/.test(sql)&&!/FROM "public"."User"/.test(sql))) {
        const explain = await p.$queryRawUnsafe('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+sql,...args)
        const plan=explain[0]['QUERY PLAN'][0]
        function visit(n) {
          if(n['Relation Name']) plans.push({path,table:n['Relation Name'],scan:n['Node Type'],rows:n['Actual Rows'],removed:n['Rows Removed by Filter']||0,hits:n['Shared Hit Blocks'],ms:plan['Execution Time']})
          for(const c of n.Plans||[])visit(c)
        }
        visit(plan.Plan)
      }
    }
    return rows
  }
  for(const path of paths) {
    assert.equal((await fetch(base+path)).status,401)
    await read(path,true)
  }
  const reference = process.argv[2] && JSON.parse(fs.readFileSync(process.argv[2]))
  if(reference) for(const path of paths) assert.equal(data[path].sha256,reference.api[path].sha256,path)
  const cpu=process.cpuUsage(), start=performance.now()
  let peak=process.memoryUsage.rss()
  do {
    for(const path of paths) {
      await read(path,false)
      peak=Math.max(peak,process.memoryUsage.rss())
    }
  } while(performance.now()-start<15000)
  const elapsed=performance.now()-start, used=process.cpuUsage(cpu)
  for(const [path,list] of Object.entries(times)){
    list.sort((a,b)=>a-b)
    data[path].samples=list.length
    for(const pct of [50,95,99])data[path]['p'+pct]=+list[Math.ceil(list.length*pct/100)-1].toFixed(2)
  }
  // Compare search results with the original JS predicate on the same rows.
  for(const [type,fields] of [['products',['productCode','description','layoutCode']],['clients',['fullName','companyName','city','emailId']]]){
    const all=await (await fetch(base+type,{headers})).json()
    for(const term of ['1999','499','p12','Demo 2','%199','_199','\\199','K199','CITY','İ','0','1 2','100','Light 199','DEMO 499','p1999']){
      const result=await fetch(base+type+'?search='+encodeURIComponent(term),{headers})
      assert.equal(result.status,200)
      const expected=all.filter(x=>fields.some(f=>(x[f]||'').toLowerCase().includes(term.toLowerCase())))
      assert.equal(hash(await result.text()),hash(JSON.stringify(expected)),type+term)
    }
  }
  server.close()
  const dir='../client/dist/'
  const html=fs.readFileSync(dir+'index.html','utf8')
  const assets=fs.readdirSync(dir+'assets').map(name=>{
    const b=fs.readFileSync(dir+'assets/'+name)
    return {name,bytes:b.length,gzip:require('zlib').gzipSync(b).length,initial:html.includes(name)}
  })
  const initialBytes=assets.filter(x=>x.initial).reduce((n,x)=>n+x.bytes,Buffer.byteLength(html))
  const initialGzip=assets.filter(x=>x.initial).reduce((n,x)=>n+x.gzip,require('zlib').gzipSync(html).length)
  const report={api:data,plans,elapsedMs:Math.round(elapsed),peakRSS:peak,cpuPercent:+((used.user+used.system)/elapsed/10).toFixed(2),assets,initialBytes,initialGzip}
  fs.writeFileSync('../perf/result.json',JSON.stringify(report,null,2)+'\n')
  console.log('PASS',initialBytes,initialGzip,peak,report.cpuPercent,paths.map(x=>data[x].p95))
}
main().catch(e=>{console.error('Check failed',e.name,e.code,e.stack?.split('\n').find(x=>x.includes('measure.cjs:')));process.exitCode=1}).finally(()=>p.$disconnect())
