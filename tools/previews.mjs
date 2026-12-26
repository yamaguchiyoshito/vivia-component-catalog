import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {serve} from '../tests/server.mjs'
import {screens,screenId} from '../src/atlas/model.js'
const {base,close}=await serve()
const browser=await chromium.launch()
try{
  mkdirSync('storybook-static/previews',{recursive:true})
  const page=await browser.newPage({viewport:{width:790,height:1080},reducedMotion:'reduce'})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>{throw e})
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort())
  for (const s of screens){
    await page.goto(base+'iframe.html?viewMode=story&id='+screenId(s.id)+'&tone=day')
    const demo=page.locator('.atlas[data-ready=true] .at-demo')
    await demo.waitFor()
    await page.evaluate(async()=>{await document.fonts.ready; await Promise.all([...document.querySelectorAll('.at-demo img')].map(i=>i.decode()))})
    await demo.screenshot({animations:'disabled',path:'storybook-static/previews/'+s.id+'.jpg',type:'jpeg',quality:86})
  }
  console.log('PREVIEWS',screens.length)
}finally{await browser.close();close()}
