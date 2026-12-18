// Intercept Chromium in the test process. No HTTP or file downloads.
const req = require('node:module').createRequire(require.resolve('../server/package.json'))
const crypto = require('node:crypto')
const assert = require('node:assert/strict')
const browser = req('puppeteer')
let html
browser.launch = async()=>({
  newPage:async()=>({
    setViewport:async()=>{},
    setContent:async s=>{html=s},
    evaluateHandle:async()=>{},
    pdf:async()=>Buffer.alloc(0)
  }),
  close:async()=>{}
})
const {generatePDF}=req('./utils/pdfGenerator')
const original={exports:{}}
const file=req.resolve('./utils/pdfGenerator')
const oldSource=require('node:fs').readFileSync(require('node:path').join(__dirname,'original-pdf.js'),'utf8')
new Function('require','module','__dirname',oldSource)(require('node:module').createRequire(file),original,require('node:path').dirname(file))
const rec={label:'A',brandName:'Demo',productCode:'ABC',quantity:2,rate:10,amount:20,listPrice:10,discountPercent:0}
const quotation={
  quoteNumber:'SYNTHETIC-1', quoteTitle:'Test', projectName:'Demo', createdAt:new Date('2026-01-01'),
  client:{fullName:'Test',companyName:'Demo'}, gstRate:18,
  lineItems:[{sno:1,description:'Demo',productCode:'P1',productImageUrl:'/assets/logo.png',polarDiagramUrl:'/assets/logo2.png',
    recommendations:[rec],recommendationsByLabel:{A:rec},bodyColours:[],reflectorColours:[],colourTemps:[],beamAngles:[],cri:[],customFields:{}}]
}
async function run(){
  for(const mode of ['final','all_recs','final_lights_gallery']){
    html=null
    await original.exports.generatePDF(structuredClone(quotation),{companyName:'Fixture'},mode)
    const before=html
    html=null
    await generatePDF(structuredClone(quotation),{companyName:'Fixture'},mode)
    assert(html===before,mode+' HTML changed')
    assert(html.includes('data:image/png;base64,'))
    console.log(mode,html.length,crypto.createHash('sha256').update(html).digest('hex'))
  }
}
run()
