import {chromium} from 'playwright'
import {readFileSync, readdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {serve} from './server.mjs'
import {sites} from '../tools/sites.mjs'
import {byId,external,legacy,screenId,screens,studies,storyId} from '../src/atlas/model.js'

const entries=JSON.parse(readFileSync('storybook-static/index.json')).entries
const names=['vivia--overview','vivia--changes',...legacy.map(([id])=>'vivia--'+id),...studies.map(storyId)]
assert.deepEqual(Object.keys(entries).sort(),names.sort())
assert.equal(new Set(studies.map(s=>s.id)).size,studies.length)
assert.deepEqual(readdirSync('storybook-static/previews').sort(),screens.filter(s=>s.product!=='app').map(s=>s.id+'.jpg').sort())
assert.deepEqual(readdirSync('storybook-static/lp').sort(),['NOTICE.txt','concept-symbol-ivory.svg','pond.webp','reading.webp'])
assert.equal(screens.filter(s=>s.product==='reader').length,18)
for(const study of studies) for(const id of study.items) assert.ok(byId[id])

const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const {base,origin,close}=await serve(sites())
const failures=[]
const url=id=>base+'iframe.html?viewMode=story&id='+id
async function inspect(width){
  const page=await browser.newPage({viewport:{width,height:990},locale:'ja-JP',reducedMotion:'reduce'})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>failures.push(e.message))
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))failures.push(r.url())})
  const find=s=>page.locator(s)
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().method()==='GET'?r.continue():r.abort())
  async function open(id) {
    await page.goto(url(id),{waitUntil:'domcontentloaded'})
    await find('.catalog[data-ready=true]').waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' overflow at '+width)
  }
  await open('vivia--overview')
  const cards=find('.at-card')
  assert.equal(await cards.count(),25)
  await page.evaluate(async()=>{await Promise.all([...document.querySelectorAll('.at-grid img')].map(i=>{i.loading='eager';return i.decode()}))})
  for(const [product,n] of Object.entries({reader:18,app:2,lp:3,capture:2,all:25})){
    await find('[data-product='+product+']').click()
    assert.equal(await cards.count(),n)
  }
  await find('input[type=search]').fill('雨景 焦点')
  assert.equal(await cards.count(),1)
  assert.match(await cards.first().getAttribute('href'),/screen-reader--rain$/)
  await find('input[type=search]').fill('存在しない画面')
  await find('.at-none button').click()
  assert.equal(await cards.count(),25)
  for(const [i,n] of [3,3,7,4,7,25,5].entries()){
    await find('[data-level="'+(i+1)+'"]').click()
    assert.equal(await cards.count(),n)
    for(const href of await cards.evaluateAll(list=>list.map(el=>el.getAttribute('href'))))assert.ok(entries[href.split('/story/')[1]],href)
  }
  for(const study of studies){
    await open(storyId(study))
    await find('[data-mode=night]').click()
    assert.equal(await find('.atlas').getAttribute('data-theme'),'night')
    const checkScreen=async item=>{
      const el=find('iframe[data-screen="'+item.id+'"]')
      if(item.product==='app'){
        assert.equal(await el.count(),0)
        assert.equal(await find('.at-private').count()>0,true)
      } else {
        const expected=item.product==='capture'?'./runtime/capture/index.html#'+item.id:'/vivia-'+item.product+'/'+(item.hash??'#'+item.id)
        assert.equal(await el.getAttribute('src'),expected)
        if(study.level===6 && external(item))
          assert.equal(await find('.at-tools a').last().getAttribute('href'),external(item))
      }
    }
    if(study.level===7) {
      for(let i=0;i<study.items.length;i++){
        assert.equal(await find('[data-step][aria-pressed=true]').getAttribute('data-step'),String(i))
        assert.equal(await find('.at-how a').getAttribute('href'),'./?path=/story/'+screenId(study.items[i]))
        await checkScreen(byId[study.items[i]])
        await find('[data-go]').click()
      }
      assert.ok(await find('[data-prev]').isDisabled())
    } else {
      for(const id of study.items)await checkScreen(byId[id])
      if(study.level===6 && byId[study.id].product!=='app'){
        assert.equal(await find('iframe').count(),1)
        assert.equal(await find('.at-tools a').first().getAttribute('href'),'./iframe.html?viewMode=story&id='+storyId(study)+'&canvas=full')
        await find('.at-reset').click()
      }
      if(study.level===3 && byId[study.items[0]].product!=='app'){
        await find('.at-target').click()
        await find('[data-located=true]').waitFor()
      }
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),study.id)
  }
  if(width===1440){
    await page.goto(base+'?path=/story/vivia--overview')
    const preview=page.frameLocator('#storybook-preview-iframe')
    await preview.locator('[data-product=reader]').click()
    await preview.locator('a[href$="screen-reader--rain"]').click()
    await preview.frameLocator('iframe.at-product').locator('canvas#rain').waitFor()
    await preview.locator('.at-related a[href$="level-5--weather"]').click()
    await preview.locator('.at-pair').waitFor()
    await preview.frameLocator('iframe[data-screen=rain]').locator('canvas#view').waitFor()
    const lp=preview.frameLocator('iframe[data-screen=cover]')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await lp.locator('#motion').click()
    await lp.locator('#motion[data-paused=true]').waitFor()
    await lp.locator('#motion').click()
    await lp.locator('#motion[data-paused=false]').waitFor()
  }
  await page.close()
  console.log('Atlas OK',width,'px, 7 levels, 23 public + 2 local entries')
}
try{
  for(const width of [390,1440])await inspect(width)
  assert.deepEqual(failures,[])
}finally{await browser.close();close()}
