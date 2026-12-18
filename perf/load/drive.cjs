// Launch from the env-free isolated server copy via local.ps1.
const fs=require('node:fs'), os=require('node:os'), assert=require('node:assert/strict')
const {spawn,execFileSync}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const {once}=require('node:events')
const {setTimeout:wait}=require('node:timers/promises')
const req=require('node:module').createRequire(require.resolve('../server/package.json'))
const url=new URL(process.env.DATABASE_URL)
assert.equal(url.host,'127.0.0.1:55438')
assert.equal(url.pathname,'/postgres')
assert(!url.search && !fs.existsSync('.env'))
assert.equal(execFileSync('docker',['port','dam-perf-20261218','5432/tcp'],{encoding:'utf8'}).trim(),'127.0.0.1:55438')
process.env.JWT_SECRET=randomUUID()
process.env.NODE_ENV='development'
const db=req('./lib/prisma')
const n=Number(process.argv[2])
const fast=process.argv[4]==='fast'
if(fast)assert.equal(n,500)
assert([100,500,1000].includes(n))
const cpuDB=()=>Number(execFileSync('docker',['exec','dam-perf-20261218','cat','/sys/fs/cgroup/cpu.stat'],{encoding:'utf8'}).match(/usage_usec (\d+)/)[1])
const mem=()=>Object.fromEntries(['rss','heapUsed','external'].map(k=>[k,+(process.memoryUsage()[k]/1048576).toFixed(1)]))
const quant=(a,q)=>a.length?+a.slice().sort((x,y)=>x-y)[Math.ceil(a.length*q)-1].toFixed(2):null
async function run(){
 const user=await db.user.findUnique({where:{id:'demo'}})
 assert.equal(user.email,'demo@example.invalid')
 assert.equal(user.role,'STAFF')
 const original=await db.client.findUnique({where:{id:'c1'}})
 assert.equal(original.fullName,'Demo 1')
 assert.equal(original.city,'City')
 assert.equal(original.customAttributes,'[]')
 assert.equal(original.customLabels,null)
 const source=fs.readFileSync('index.js','utf8').split('// Unified graceful shutdown helper')[0]
 assert(source.includes("app.use('/api', apiLimiter)")&&!source.includes('app.listen('))
 const app=new Function('require','__dirname',source+'\nreturn app')(req,process.cwd())
 const server=require('http').createServer(app)
 const paths={}, samples=[],statuses={}
 let active=0,peak=0,completed=0,failures=0
 server.prependListener('request',(request,response)=>{
   active++;peak=Math.max(peak,active)
   const start=performance.now()
   const key=request.method+' '+request.url.split('?')[0]+(request.url.includes('?')?' search':'')
   response.once('close',()=>{
     active--;completed++
     const code=response.statusCode
     if(code>=400||!response.writableFinished)failures++
     statuses[code]=(statuses[code]||0)+1
     ;(paths[key]??=[]).push(performance.now()-start)
   })
 })
 server.listen(55439,'127.0.0.1')
 await once(server,'listening')
 const pass=randomUUID()
 const where={id:'demo'}
 const hash=req('bcryptjs').hashSync(pass,10)
 const begin=Date.now()
 let child,timer,reason='',low=0,polling=false
 const base=mem(), cpu=process.cpuUsage(), dbStart=cpuDB()
 const read=async()=>{
   if(polling)return
   polling=true
   try{
     const [row]=await db.$queryRawUnsafe("select count(*)::int as connections,count(*) filter(where state='active' and pid<>pg_backend_pid())::int as busy from pg_stat_activity where datname=current_database()")
     samples.push({sec:Math.round((Date.now()-begin)/1000),...mem(),...row,active,completed,freeMiB:Math.round(os.freemem()/1048576)})
   }finally{polling=false}
 }
 try{
   // The existing disposable demo account has no stored cleartext password.
   await db.user.update({where,data:{passwordHash:hash}})
   child=spawn(process.argv[3],['run','--quiet','--no-usage-report','--address','127.0.0.1:6565','../perf/scenario.js'],{
     stdio:['ignore','ignore','pipe'],env:{SystemRoot:process.env.SystemRoot,TEMP:os.tmpdir(),TMP:os.tmpdir(),LOCAL_FAST:fast?"yes":"no",LOCAL_PASS:pass,LOCAL_VUS:String(n),GOMEMLIMIT:'650MiB',K6_NO_USAGE_REPORT:'true',K6_NO_COLOR:'true',K6_NO_UPDATE_CHECK:'true'}
   })
   child.stderr.on('data',b=>{
     const line=String(b)
     if(/level=error/.test(line))console.error('k6 error',line.replaceAll(pass,'[redacted]').slice(0,220))
   })
   timer=setInterval(()=>{
     low=os.freemem()<220*1048576?low+1:0
     if(low>=4||active>100||failures>=3&&failures/completed>.01||Date.now()-begin>180000){
       reason=low>=4?'memory pressure':active>100?'request backlog':failures?'errors':'timeout'
       child.kill()
     }
     if(samples.length===0||Date.now()-begin-samples.at(-1).sec*1000>=1800)read().catch(()=>{})
   },1000)
   const [exit]=await once(child,'exit')
   clearInterval(timer)
   await read()
   const duration=(Date.now()-begin)/1000,used=process.cpuUsage(cpu)
   const dbCPU=(cpuDB()-dbStart)/duration/10000
   if(fast && exit===108 && statuses[429])reason='local rate limit'
   const end=mem()
   await wait(10000)
   const idle=mem(); if(fast)await wait(50000); const longIdle=mem()
   global.gc();await wait(1000);global.gc()
   const gc=mem()
   assert.deepEqual(await db.client.findUnique({where:{id:'c1'}}),original)
   const result={n,exit,reason,duration,base,end,idle,longIdle,gc,peak,completed,statuses,dbCPU:+dbCPU.toFixed(2),appCPU:+((used.user+used.system)/duration/10000).toFixed(2),paths:{},samples}
   for(const [k,v] of Object.entries(paths))result.paths[k]={count:v.length,p50:quant(v,.5),p95:quant(v,.95),p99:quant(v,.99)}
   fs.writeFileSync('../perf/server-'+(fast?'fast-':'')+n+'.json',JSON.stringify(result,null,2))
   console.log('RESULT',JSON.stringify({n,exit,reason,completed,statuses,peak,idle,gc}))
   if(exit!==0&&exit!==99&&!reason)process.exitCode=1
 } finally {
   clearInterval(timer)
   if(child?.exitCode===null)child.kill()
   server.close()
   await db.user.updateMany({where:{id:'demo',passwordHash:hash},data:{passwordHash:user.passwordHash}})
   assert.equal((await db.user.findUnique({where})).passwordHash,user.passwordHash)
 }
}
run().catch(e=>{console.error('Runner failed',e.name,e.code,e.stack?.split('\n').find(x=>x.includes('drive.cjs:')));process.exitCode=1}).finally(()=>db.$disconnect())
