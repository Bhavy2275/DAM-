// Run from the isolated server folder. Route callbacks only, no database client.
const assert = require('node:assert/strict')
const req = require('node:module').createRequire(require.resolve('../server/package.json'))
const key = req.resolve('./lib/prisma')
const db = {}
require.cache[key] = { id:key, loaded:true, exports:db }
const routes = req('./routes/quotations').stack
async function trace(path, count) {
  const rows = Array.from({length:count},(_,i)=>({id:String(i),lineItems:[]}))
  let reads=0, writes=0
  const mock = {
    findMany: async()=>{ reads++; return rows },
    update: async()=>{ writes++ }
  }
  db.quotation = db.quotationItem = mock
  const handler = routes.find(r=>r.route?.path===path).route.stack.at(-1).handle
  let ok=false
  await handler({params:{id:'fixture'},body:{itemIds:rows.map(r=>r.id)}},{json(){ok=true}})
  assert(ok)
  assert.equal(writes,count)
  console.log(path,count,{reads,writes})
}
async function run(){
  for(const n of [10,50,100])await trace('/:id/items/reorder',n)
  await trace('/recalculate-all',1000)
}
run()
