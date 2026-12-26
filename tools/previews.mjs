import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {serve} from './serve.mjs'
import {sites} from './sites.mjs'
import {screens,screenId} from '../src/atlas/model.js'
import {exercise as reader,init} from '../tests/reader-product.mjs'
import {exercise as capture} from './capture-runtime.mjs'

// Public callers may only export the public screens. A complete local catalog
// holds all thumbnails in memory for the lifetime of its loopback server.
export async function previews(host,app){
  const browser=await chromium.launch({args:['--disable-partial-raster','--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const images=new Map()
  try{
    for (const s of screens){
      if(s.product==='app'&&!app)continue
      const p=await browser.newPage({viewport:{width:1024,height:660},locale:'ja-JP',timezoneId:'Asia/Tokyo',reducedMotion:'reduce'})
      try{
        p.setDefaultTimeout(24000)
        const errors=[]
        p.on('pageerror',e=>errors.push(e.message))
        await p.route('**/*',r=>r.request().url().startsWith(host.origin+'/')&&r.request().method()==='GET'?r.continue():r.abort())
        if(s.product==='reader') await p.addInitScript(init)
        await p.goto(host.base+'iframe.html?viewMode=story&id='+screenId(s.id)+'&canvas=full',{waitUntil:'domcontentloaded'})
        const frame=await (await p.locator('iframe.at-product').elementHandle()).contentFrame()
        if(s.product==='lp'){
          await frame.locator(s.hash).waitFor()
          await frame.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
        } else await ({reader,capture,app})[s.product]({frame,id:s.id,phase:'ready'})
        const bytes=await p.screenshot({animations:'disabled',type:'jpeg',quality:88})
        if(errors.length)throw Error(s.id+': '+errors[0])
        images.set(s.id,bytes)
      } finally {await p.close()}
    }
  }finally{await browser.close()}
  return images
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const host=await serve(sites())
  try{
    const images=await previews(host)
    if(images.size!==23)throw Error('Public preview count')
    mkdirSync('storybook-static/previews',{recursive:true})
    for(const [id,bytes] of images)writeFileSync('storybook-static/previews/'+id+'.jpg',bytes)
    console.log('PUBLIC PREVIEWS',images.size)
  }finally{host.close()}
}
