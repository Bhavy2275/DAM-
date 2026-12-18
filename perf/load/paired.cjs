const fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto')
const req=require('module').createRequire(require.resolve('../server/package.json'))
const variant=process.argv[2]
const url=new URL(process.env.DATABASE_URL)
assert.equal(url.host,'127.0.0.1:55438')
assert.equal(url.pathname,'/postgres')
assert(!url.search && !fs.existsSync('.env'))
process.env.JWT_SECRET=crypto.randomUUID()
const {PrismaClient}=req('@prisma/client')
const p=new PrismaClient({log:[{emit:'event',level:'query'}]})
const stats={}, mem=[], sql=new Set()
let db=0
p.$on('query',e=>{db+=e.duration;sql.add(e.query)})
const paths=['products','products?search=P1999','clients','clients?search=499','quotations','dashboard/stats','quotations/q1']
const base=JSON.parse(fs.readFileSync('../perf/baseline.json')).api
async function run(){
 assert.equal((await p.user.findUnique({where:{id:'demo'}})).email,'demo@example.invalid')
 const key=req.resolve('./lib/prisma')
 require.cache[key]={exports:p,loaded:true}
 const app=req('express')()
 for(const r of ['products','clients','dashboard','quotations']){
   const name=variant==='original'&&['products','clients'].includes(r)?'old-'+r:r
   app.use('/'+r,req('./routes/'+name))
 }
 const s=app.listen(0,'127.0.0.1')
 await require('events').once(s,'listening')
 const headers={authorization:'Bearer '+req('jsonwebtoken').sign({id:'demo'},process.env.JWT_SECRET)}
 const sample=()=>{let {rss,heapUsed,external}=process.memoryUsage();return [rss,heapUsed,external].map(n=>+(n/1048576).toFixed(2))}
 for(let cycle=-2;cycle<32;cycle++){
   for(const path of paths){
     db=0;sql.clear()
     const t=performance.now()
     const res=await fetch('http://127.0.0.1:'+s.address().port+'/'+path,{headers})
     const b=Buffer.from(await res.arrayBuffer())
     const ms=performance.now()-t
     assert.equal(crypto.createHash('sha256').update(b).digest('hex'),base[path].sha256)
     if(cycle<0)continue
     const row=stats[path]??={ms:[],db:[],sql:crypto.createHash('sha256').update([...sql].join(' ')).digest('hex').slice(0,12)}
     row.ms.push(+ms.toFixed(2));row.db.push(db)
     mem.push(sample())
   }
   if(cycle===-1)global.gc()
 }
 s.close()
 const end=sample()
 await new Promise(resolve=>setTimeout(resolve,1500))
 global.gc();await new Promise(resolve=>setTimeout(resolve,500));global.gc()
 const idle=sample(),peak=idle.map((_,i)=>Math.max(...mem.map(x=>x[i])))
 console.log(JSON.stringify({variant,peak,end,idle}))
 fs.appendFileSync('../perf/paired.jsonl',JSON.stringify({variant,peak,end,idle,stats})+'\n')
}
run().catch(e=>{console.error(e.name,e.code);process.exitCode=1}).finally(()=>p.$disconnect())
