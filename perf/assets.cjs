// Local helper tests. Expose private functions in memory only.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const file=require.resolve('../server/utils/pdfGenerator.js')
const req=require('node:module').createRequire(file)
const src=fs.readFileSync(file,'utf8')
const wizard=fs.readFileSync(require.resolve('../client/src/pages/QuotationWizard.jsx'),'utf8')
const images=wizard.match(/<img\b[\s\S]*?\/>/g)||[]
console.log('wizard images, sized lazy images:',images.length,images.filter(x=>x.includes('loading="lazy"')&&x.includes('width={44}')&&x.includes('height={44}')).length)
let sync=0,asyncReads=0
const io={...fs,readFileSync(...args){sync++;return fs.readFileSync(...args)},
  promises:{...fs.promises,readFile(...args){asyncReads++;return fs.promises.readFile(...args)}}}
const helpers=new Function('require','module','__dirname',src+'\nreturn {toBase64:createImageLoader(),getBrandLogoB64}')(x=>x==='fs'?io:req(x),{},path.dirname(file))
async function run(){
  const expected='data:image/png;base64,'+fs.readFileSync(path.resolve(path.dirname(file),'../assets/logo.png')).toString('base64')
  const results=await Promise.all(Array.from({length:20},()=>helpers.toBase64('/assets/logo.png')))
  for(const result of results)assert.equal(result,expected)
  assert.equal(await helpers.toBase64('/assets/no-fixture.png'),null)
  assert.equal(await helpers.getBrandLogoB64('logo.png'),expected)
  assert.equal(await helpers.getBrandLogoB64('logo.png'),expected)
  console.log('verified 20 images, missing file, logo and cache',{sync,asyncReads})
}
run()
