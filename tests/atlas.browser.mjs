import {chromium} from 'playwright'
import {readFileSync, readdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {serve} from './server.mjs'
import {exerciseScreens} from './screen-interactions.mjs'
import {byId,external,legacy,screenId,screens,studies,storyId} from '../src/atlas/model.js'

const entries=JSON.parse(readFileSync('storybook-static/index.json')).entries
const names=['vivia--overview','vivia--changes',...legacy.map(([id])=>'vivia--'+id),...studies.map(storyId)]
assert.deepEqual(Object.keys(entries).sort(),names.sort())
assert.equal(new Set(studies.map(s=>s.id)).size,studies.length)
assert.deepEqual(readdirSync('storybook-static/previews').sort(),screens.map(s=>s.id+'.jpg').sort())
assert.deepEqual(readdirSync('storybook-static/lp').sort(),['NOTICE.txt','concept-symbol-ivory.svg','pond.webp','reading.webp'])
assert.equal(screens.filter(s=>s.product==='reader').length,18)
for(const study of studies) for(const id of study.items) assert.ok(byId[id])

const browser=await chromium.launch()
const {base,close}=await serve()
const failures=[]
const url=id=>base+'iframe.html?viewMode=story&id='+id
async function inspect(width){
  const page=await browser.newPage({viewport:{width,height:990},locale:'ja-JP',reducedMotion:'reduce'})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>failures.push(e.message))
  page.on('response',r=>{if(r.status()>=400)failures.push(r.url())})
  const find=s=>page.locator(s)
  const embedded=[]
  await page.route('**/*',route=>{
    const req=route.request()
    if(req.url().startsWith(base))return route.continue()
    if(req.resourceType()==='document' && /^https:\/\/yamaguchiyoshito\.github\.io\/vivia-(lp|reader)\/$/.test(req.url().split('#')[0])){
      embedded.push(req.url())
      return route.fulfill({contentType:'text/html',body:'<title>test</title>Public page'})
    }
    failures.push(req.method()+' '+req.url())
    return route.abort()
  })
  async function open(id){
    await page.goto(url(id))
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
    if(study.level===6) {
      if(study.id==='discovery') {
        assert.equal(await find('.vr-pair').evaluate(el=>el.getAnimations({subtree:true}).length),0)
        assert.ok(await find('.vr-gap').isVisible())
      }
      const screen=byId[study.id]
      const live=external(screen)
      if(!live){
        assert.equal(await find('.atlas').locator('.at-live, .at-frame, iframe, a[href^=http]').count(),0)
        assert.ok((await find('.at-demo').innerText()).includes('合成例'))
      } else {
        const count=embedded.length
        assert.equal(await find('.at-tools a').getAttribute('href'),live)
        assert.equal(await find('.at-frame iframe').count(),0)
        await find('.at-live').click()
        const frame=find('.at-frame iframe')
        assert.equal(await frame.getAttribute('src'),live)
        assert.equal(await frame.getAttribute('sandbox'),'allow-scripts')
        assert.equal(await frame.getAttribute('referrerpolicy'),'no-referrer')
        await page.frameLocator('.at-frame iframe').getByText('Public page').waitFor()
        assert.equal(embedded.length,count+1)
        await find('.at-live').click()
        assert.equal(await frame.count(),0)
        await find('.at-demo').waitFor()
      }
      await find('.at-reset').click()
    } else if(study.level===3) {
      if(study.id==='light'){
        const bg=await find('.at-light').evaluate(el=>getComputedStyle(el).backgroundImage)
        assert.ok(bg.includes(base+'lp/pond.webp'),bg)
      }
      const buttons=find('.at-part button')
      const before=await find('.at-part').innerHTML()
      await buttons.last().click()
      assert.notEqual(await find('.at-part').innerHTML(),before,study.id)
    } else if(study.level===7){
      for(let i=0;i<study.items.length;i++){
        assert.equal(await find('[data-step][aria-pressed=true]').getAttribute('data-step'),String(i))
        assert.equal(await find('.at-how a').getAttribute('href'),'./?path=/story/'+screenId(study.items[i]))
        await find('[data-go]').click()
      }
      assert.ok(await find('[data-prev]').isDisabled())
    } else {
      assert.equal(await find('.at-pair .at-demo').count(),2)
      await find('.at-pair .at-demo').last().locator('button:visible:enabled').first().click()
    }
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),study.id)
  }
  assert.equal(embedded.length,21)
  if(width===1440){
    await page.goto(base+'?path=/story/vivia--overview')
    const preview=page.frameLocator('#storybook-preview-iframe')
    await preview.locator('[data-product=reader]').click()
    await preview.locator('a[href$="screen-reader--rain"]').click()
    await preview.locator('.vr-rain').first().waitFor()
    await preview.locator('.at-related a[href$="level-5--weather"]').click()
    await preview.locator('.at-pair').waitFor()
  }
  await page.close()
  console.log('Atlas OK',width,'px, 7 levels, 25 screens, 21 opt-in embed targets (stubbed)')
}
try{
  for(const width of [390,1440]){
    await inspect(width)
    await exerciseScreens(browser,base,width)
  }
  assert.deepEqual(failures,[])
}finally{await browser.close();close()}
