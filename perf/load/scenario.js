import exec from 'k6/execution'
import http from 'k6/http'
import { sleep, fail } from 'k6'
import { Counter, Trend } from 'k6/metrics'
const n = Number(__ENV.LOCAL_VUS)
const fast = __ENV.LOCAL_FAST==='yes'
const ramp = fast ? 20 : {100:10,500:42,1000:82}[n]
if (!ramp) throw Error('Unsupported local stage')
const origin = 'http://127.0.0.1:55439/api/'
const total = new Counter('actions')
const first = new Counter('distinct_users')
const errors = new Counter('failures')
const limited = new Counter('limited')
const lists = new Trend('lists',true)
const lookup = new Trend('lookup',true)
const paths = ['clients','quotations','products?search=P1999','quotations/q1','clients?search=499']
export const options = {
  discardResponseBodies:true, maxRedirects:0,
  scenarios:{browse:{executor:'ramping-vus',startVUs:0,
    stages:[{duration:ramp+'s',target:n},{duration:'25s',target:n},{duration:'10s',target:0}],
    gracefulRampDown:'0s',gracefulStop:'0s'}},
  summaryTrendStats:['avg','med','p(95)','p(99)','max'],
  thresholds:{lists:['p(95)<2000'],lookup:['p(95)<1000'],
    http_req_failed:[{threshold:'rate<0.01',abortOnFail:true,delayAbortEval:'5s'}]}
}
export function setup(){
  const login=http.post(origin+'auth/login',JSON.stringify({email:'demo@example.invalid',password:__ENV.LOCAL_PASS}),
    {headers:{'Content-Type':'application/json'},timeout:'8s'})
  if(login.status!==200||!login.cookies.token)fail('Local login failed')
  const token=login.cookies.token[0].value
  // Save the fixture's existing values exactly once. No financial writes.
  const save=http.put(origin+'clients/c1',JSON.stringify({city:'City',customAttributes:[]}),
    {headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},timeout:'8s'})
  if(save.status!==200)fail('Local save failed')
  return token
}
export default function(token){
  const i=(__VU-1+__ITER)%paths.length
  if(__ITER===0)first.add(1)
  const res=http.get(origin+paths[i],{headers:{Authorization:'Bearer '+token},timeout:'8s'})
  total.add(1)
  limited.add(res.status===429?1:0)
  errors.add(res.status===200?0:1)
  if(fast && res.status===429)exec.test.abort('Reached local IP rate limit')
  if(res.status===200)(i<2?lists:lookup).add(res.timings.duration)
  // Spread requests over a single development rate-limit window.
  sleep((fast?10:ramp)*(1+Math.random()*0.12))
}
export function handleSummary(data){
  const out={}
  for(const k of ['vus','vus_max','http_reqs','http_req_failed','http_req_duration','lists','lookup','actions','distinct_users','failures','limited','data_received'])
    out[k]=data.metrics[k]?.values
  return {['../perf/k6-'+(fast?'fast-':'')+n+'.json']:JSON.stringify(out)}
}
