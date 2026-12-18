const fs=require('fs'),assert=require('assert/strict'),os=require('os')
const {spawn,execFileSync}=require('child_process')
const {once}=require('events')
const req=require('module').createRequire(require.resolve('../server/package.json'))
const url=new URL(process.env.DATABASE_URL)
assert.equal(url.host,'127.0.0.1:55438')
assert.equal(url.pathname,'/postgres')
assert(!url.search&&!fs.existsSync('.env'))
assert.equal(execFileSync('docker',['port','dam-perf-20261218','5432/tcp'],{encoding:'utf8'}).trim(),'127.0.0.1:55438')
process.env.JWT_SECRET=require('crypto').randomUUID()
process.env.NODE_ENV='development'
const db=req('./lib/prisma')
const mode=process.argv[4]
const n=Number(process.argv[2])
assert(n>=5&&n<=1000&&n%5===0)
async function run(){
 const user=await db.user.findUnique({where:{id:'demo'}})
 assert.equal(user.email,'demo@example.invalid')
 assert.equal(user.role,'STAFF')
 assert.equal(await db.quotation.count(),1000)
 const src=fs.readFileSync('index.js','utf8').split('// Unified graceful shutdown helper')[0]
 assert(src.includes("app.use('/api', apiLimiter)")&&!src.includes('app.listen('))
 const app=new Function('require','__dirname',src+'\nreturn app')(req,process.cwd())
 const server=require('http').createServer(app)
 let active=0,peak=0,first,last,closed,low=0,peakRSS=0
 const statuses={}
 server.prependListener('request',(r,s)=>{
   if(r.method!=='GET')return
   first??=Date.now()
   last=Date.now()
   peak=Math.max(peak,++active)
   s.once('close',()=>{
     active--
     closed??=Date.now()
     const k=s.writableFinished?s.statusCode:'aborted'
     statuses[k]=(statuses[k]||0)+1
   })
 })
 server.listen(55439,'127.0.0.1',2048)
 await once(server,'listening')
 try{
   const child=spawn(process.argv[3],['run','--quiet','--no-usage-report','--address','127.0.0.1:6565','../perf/burst.js'],{stdio:['ignore','pipe','ignore'],env:{
     SystemRoot:process.env.SystemRoot,TEMP:os.tmpdir(),TMP:os.tmpdir(),MODE:mode,LOCAL_VUS:String(n),
     LOCAL_SESSION:req('jsonwebtoken').sign({id:'demo'},process.env.JWT_SECRET,{expiresIn:'3m'}),
     GOMEMLIMIT:'650MiB',K6_NO_USAGE_REPORT:'true',K6_NO_UPDATE_CHECK:'true'}})
   const netCodes=new Set()
   child.stdout.on('data',b=>{for(const m of String(b).matchAll(/NETCODE (\d+)/g))netCodes.add(m[1])})
   const timer=setInterval(()=>{
     peakRSS=Math.max(peakRSS,Math.round(process.memoryUsage.rss()/1048576))
     low=os.freemem()<180*1048576?low+1:0
     if(low>=6)child.kill()
   },250)
   const [exit]=await once(child,'exit')
   clearInterval(timer)
   assert([0,99].includes(exit))
   const result=JSON.parse(fs.readFileSync('../perf/click-'+mode+'-'+n+'.json'))
   assert.equal(result.http_reqs.count,mode==='warm'?2*n:n)
   Object.assign(result,{n,mode,netCodes:[...netCodes],peak,arrivalSpan:last-first,firstClose:closed-first,statuses,peakRSS})
   fs.writeFileSync('../perf/burst-'+mode+'-'+n+'.json',JSON.stringify(result,null,2)+'\n')
   console.log('RESULT',n,peak,last-first,statuses,result.network.count,result.elapsed.med,result.lists['p(95)'],result.lookup['p(95)'])
   if(result.failures.count/n>=.01)process.exitCode=2
 }finally{server.close()}
}
run().catch(e=>{console.error('Failed',e.name,e.code);process.exitCode=1}).finally(()=>db.$disconnect())
