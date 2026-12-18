import http from 'k6/http'
import {sleep} from 'k6'
import {Trend,Counter} from 'k6/metrics'
const warm=__ENV.MODE==='warm'
const connected=new Counter('connected'), network=new Counter('network'),httpErrors=new Counter('httpErrors'),dial=new Counter('dial')
const n=Number(__ENV.LOCAL_VUS)
const keys=['clients','quotations','productSearch','quoteDetail','clientSearch']
const urls=['clients','quotations','products?search=P1999','quotations/q1','clients?search=499']
const trends=keys.map(k=>new Trend(k,true))
const start=new Trend('launch',true), all=new Trend('elapsed',true)
const lists=new Trend('lists',true),lookup=new Trend('lookup',true), failures=new Counter('failures')
export const options={
  scenarios:{click:{executor:'per-vu-iterations',vus:n,iterations:1,maxDuration:'65s'}},
  discardResponseBodies:true,maxRedirects:0,
  summaryTrendStats:['min','med','p(95)','p(99)','max'],
  thresholds:{lists:['p(95)<2000'],lookup:['p(95)<1000'],http_req_failed:['rate<0.01']}
}
export function setup(){return Date.now()+5000}
export default function(at){
  const i=(__VU-1)%5
  const headers={Authorization:'Bearer '+__ENV.LOCAL_SESSION}
  if(warm){
    sleep(Math.max(0,at-Date.now()-3900+3000*__VU/n)/1000)
    const pre=http.options('http://127.0.0.1:55439/api/clients',null,{headers:{Origin:'http://localhost:5173','Access-Control-Request-Method':'GET'}})
    connected.add(pre.status===204?1:0)
  }
  sleep(Math.max(0,at-Date.now())/1000)
  const t=Date.now()
  const res=http.get('http://127.0.0.1:55439/api/'+urls[i],{headers,timeout:'45s'})
  const duration=Date.now()-t
  start.add(t-at)
  network.add(res.status===0?1:0)
  httpErrors.add(res.status>=400?1:0)
  dial.add(res.error_code>=1210&&res.error_code<1220?1:0)
  if(res.status===0&&__VU%10===0)console.log('NETCODE',res.error_code)
  failures.add(res.status===200?0:1)
  all.add(duration)
  trends[i].add(duration)
  if(i<2)lists.add(duration)
  else lookup.add(duration)
}
export function handleSummary(d){
  const out={}
  for(const k of [...keys,'connected','network','httpErrors','dial','lists','lookup','launch','elapsed','http_reqs','http_req_failed','failures'])out[k]=d.metrics[k]?.values
  return {['../perf/click-'+__ENV.MODE+'-'+n+'.json']:JSON.stringify(out)}
}
