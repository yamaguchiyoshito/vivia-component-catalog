import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {screens,screenId} from '../src/atlas/model.js'
import {exercise as reader,init} from './reader-product.mjs'
import {exercise as capture,reference} from '../tools/capture-runtime.mjs'
import {serve} from '../tools/serve.mjs'
import {sites} from '../tools/sites.mjs'
import {tmpdir} from 'node:os'

const launch={args:['--disable-partial-raster','--disable-accelerated-2d-canvas','--disable-gpu-rasterization','--enable-unsafe-swiftshader','--use-angle=swiftshader']}
const repo=fileURLToPath(new URL('../',import.meta.url))
const hash=data=>createHash('sha256').update(data).digest('hex')
const viewports=[{width:390,height:844},{width:1440,height:900}]
const initial=(s,id)=>s.product==='capture'?'/vivia-component-catalog/runtime/capture/index.html#'+id:'/vivia-'+s.product+'/'+(s.hash??'#'+id)
async function lp({id,frame,phase}){
  const el=s=>frame.locator(s)
  const target={routes:'#reader',install:'#capture',cover:'#top'}[id]
  await el(target).waitFor()
  if(phase==='ready'){
    await frame.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
    assert.equal(new URL(frame.url()).hash,target)
    // Chromium rounds fractional fragment scroll offsets differently for top-level
    // and nested pages. Take the same integer scroll input after checking the anchor.
    await el(target).evaluate(e=>{
      const y=e.getBoundingClientRect().top
      if(Math.abs(y)>1 && window.scrollY+innerHeight<document.documentElement.scrollHeight-1) throw Error('Incorrect section')
      window.scrollTo(0,Math.round(y+scrollY))
    })

    assert.ok(!await el('details').evaluate(e=>e.open))
  }else if(id==='cover'){
    await el('a.below').press('Enter')
    await frame.waitForURL('**/#concept')
  }else if(id==='routes'){
    const rain=el('#reader a[aria-labelledby=rain]')
    assert.equal(await rain.getAttribute('href'),'https://yamaguchiyoshito.github.io/vivia-reader/#rain')
    await el('#reader a[aria-labelledby=trial]').focus()
    await frame.page().keyboard.press('Tab')
    assert.ok(await rain.evaluate(e=>document.activeElement===e))
  }else{
    await el('details summary').press('Enter')
    assert.ok(await el('details').evaluate(e=>e.open))
  }
  await frame.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
}

export function difference(a,b) {
  const left=PNG.sync.read(a), right=PNG.sync.read(b)
  assert.equal(left.width,right.width)
  assert.equal(left.height,right.height)
  let pixels=0
  for(let i=0;i<left.data.length;i+=4) if(left.data.readUInt32BE(i)!==right.data.readUInt32BE(i))pixels++
  return pixels
}
async function open(browser,host,s,viewport,embedded,app) {
  const id=s.id
  const p=await browser.newPage({viewport,locale:'ja-JP',timezoneId:'Asia/Tokyo',reducedMotion:'reduce'})
  p.setDefaultTimeout(18000)
  const url=embedded ? host.base+'iframe.html?viewMode=story&id='+screenId(id)+'&canvas=full'
    : s.product==='app'?app.url(id):host.origin+initial(s,id)
  const errors=[]
  p.on('popup',()=>errors.push('Unrequested popup'))
  p.on('download',()=>errors.push('Unrequested download'))
  p.on('pageerror',err=>errors.push(err.message.slice(0,160)))
  await p.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(u.origin===new URL(url).origin && r.request().method()==='GET')return r.continue()
    // Article thumbnails are external data. No third-party traffic in a parity run.
    if(s.product!=='reader'||r.request().resourceType()!=='image')errors.push('Unexpected request '+r.request().resourceType())
    return r.abort()
  })
  if(s.product==='reader')await p.addInitScript(init)
  if(s.product==='capture')await p.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'))
  await p.goto(url,{waitUntil:'domcontentloaded'})
  let frame=p.mainFrame()
  if(embedded){
    const target=p.locator('.at-product[data-screen="'+id+'"]')
    await target.waitFor()
    frame=await (await target.elementHandle()).contentFrame()
    if(s.product!=='capture')await frame.waitForURL(u=>u.hash===(s.hash??'#'+id))
  }
  return {p,frame,errors}
}
async function compare(browser,live,control,s,viewport,options) {
  const {id,product}=s
  const pages=[]
  const rows=[]
  try {
    const driver={lp,reader,capture,app:options.app?.exercise}[product]
    for (const embedded of [false,true]) pages.push(await open(browser,embedded?live:control,s,viewport,embedded,options.app))
    for(const phase of ['ready','act']){
      const [a,b]=await Promise.all(pages.map(async({p,frame,errors})=>{
        await driver({id,frame,phase})
        assert.deepEqual(await frame.evaluate(()=>[innerWidth,innerHeight]),[viewport.width,viewport.height],id+' viewport')
        await p.mouse.move(0,0)
        const png=await p.screenshot({animations:'disabled',caret:'hide'})
        assert.deepEqual(errors,[],id+' runtime errors: '+errors.join(' '))
        return png
      }))
      const pixels=difference(a,b)
      if(pixels && options.evidence){
        for(const [label,bytes] of [['product',a],['catalog',b]])
          writeFileSync(join(options.evidence,[id,viewport.width,phase,label].join('-')+'.png'),bytes)
      }
      assert.equal(pixels,0,id+' '+viewport.width+' '+phase+' changed pixels: '+pixels)
      rows.push({id,product,...viewport,phase,pixels,productSha256:hash(a),catalogSha256:hash(b)})
    }
    assert.notEqual(rows[0].productSha256,rows[1].productSha256,id+' action did not change screen')
    console.log('PASS',viewport.width,id,'initial + interaction')
    if(product==='capture') {
      // Exercise the browser boundary only in the mock, after the real comparison.
      const {p,frame,errors}=pages[1]
      if(id==='capture-preview') {
        p.once('dialog',dialog=>dialog.accept())
        await frame.locator('#revert').click()
        await frame.locator('figure img').waitFor()
        await frame.locator('#save').click()
        await frame.locator('#status').filter({hasText:'見本帳では'}).waitFor()
        await frame.locator('details:not([id]) summary').click()
        await frame.locator('#copy').click()
        await frame.locator('#copy-status').filter({hasText:'コピーできません'}).waitFor()
      } else {
        await frame.locator('#save').click()
        await frame.locator('#result').filter({hasText:'見本帳では'}).waitFor()
        await frame.locator('#zip').click()
      }
      assert.equal(await frame.evaluate(async()=>(await indexedDB.databases()).length),0)
      assert.deepEqual(errors,[])
    }
    return rows
  } finally {
    await Promise.all(pages.map(({p})=>p.close()))
  }
}
export async function verify({live,builds,app,captureRoot=join(repo,'vendor/capture'),evidence,subset}){
  const temp=mkdtempSync(join(tmpdir(),'vivia-control-'))
  const browser=await chromium.launch(launch)
  const rows=[]
  let control
  try{
    const dir=join(temp,'capture')
    mkdirSync(dir)
    await reference({root:captureRoot,dir})
    control=await serve({...builds,root:join(repo,'storybook-static'),privateRoot:temp})
    if(evidence)mkdirSync(evidence,{recursive:true})
    const cases=screens.filter(s=>(s.product!=='app'||app)&&(!subset||subset.includes(s.id)))
    if(!subset)assert.equal(cases.length,app?25:23)
    for(const viewport of viewports)for(const s of cases){
      rows.push(...await compare(browser,live,control,s,viewport,{app,evidence}))
    }
    assert.equal(rows.length,cases.length*4)
    console.log('MATCH',rows.length,'screenshots, zero differing pixels')
    const report=JSON.stringify({browser:browser.version(),reducedMotion:true,rows},null,2)+'\n'
    if(evidence)writeFileSync(join(evidence,'product-parity.json'),report)
    return report
  }finally{
    control?.close()
    await browser.close()
    rmSync(temp,{force:true,recursive:true})
  }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const builds=sites(),live=await serve(builds)
  try{
    const report=await verify({live,builds,evidence:resolve('evidence')})
    writeFileSync('storybook-static/product-parity.json',report)
  }finally{live.close()}
}
