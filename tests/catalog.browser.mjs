import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync, readFileSync, rmSync, copyFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {serve} from './server.mjs'
import {compareVisuals} from './visual.mjs'
import {publishReport} from '../tools/report.mjs'

const pins = JSON.parse(readFileSync('ui.lock.json'))
const evidence = resolve('evidence')
const reportDir = resolve('storybook-static/verification')
const rows = JSON.parse(readFileSync('storybook-static/index.json')).entries
assert.equal(Object.keys(rows).length, 56)
for (const [slot, release] of Object.entries(pins)) {
  for (const [name, digest] of Object.entries(release.sha256)) {
    if (!/\.(css|js)$/.test(name)) continue
    const body = readFileSync('storybook-static/ui/'+slot+'/'+name)
    assert.equal(createHash('sha256').update(body).digest('hex'), digest, name)
  }
}
const browser = await chromium.launch({args:['--disable-gpu','--disable-partial-raster','--force-color-profile=srgb']})
const {base,close} = await serve()
const errors = []
async function open(width) {
  const page = await browser.newPage({viewport:{width,height:940},locale:'ja-JP'})
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => {if (r.status() >= 400 && r.url().startsWith(base)) errors.push(r.url())})
  page.setDefaultTimeout(8500)
  return page
}
const focus = el => el.evaluate(node => node === document.activeElement && node.matches(':focus-visible') &&
  getComputedStyle(node).outlineStyle !== 'none')
async function layout(page) {
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), page.url())
}

async function interactions(width) {
  const page = await open(width)
  const find = selector => page.locator(selector)
  const byId = name => page.getByTestId(name)
  const press = key => page.keyboard.press(key)
  const story = async name => {
    await page.goto(base+'iframe.html?viewMode=story&id=vivia--'+name)
    await find('.catalog[data-ready=true][data-state=loaded]').waitFor()
    await layout(page)
  }
  const edition = async slot => {
    await byId('edition').selectOption(slot)
    await find('.catalog[data-ready=true][data-edition='+slot+']').waitFor()
  }
  await story('overview')
  assert.equal(await find('.chapters a').count(),6)
  for (const tone of ['night','day','night']) {
    await find('[data-tone='+tone+']').click()
    assert.equal(await find('.catalog').getAttribute('data-theme'),tone)
    assert.equal(await find('[data-tone='+tone+']').getAttribute('aria-pressed'),'true')
  }
  await story('tokens')
  assert.equal(await find('.catalog').getAttribute('data-theme'),'night')
  await find('.tokens summary').click()
  assert.equal(await byId('token-count').textContent(),'44')
  assert.equal(await find('.tokens dt').count(),44)
  assert.ok(await find('.tokens dd').evaluateAll(nodes => nodes.every(n => n.textContent.trim())))
  await layout(page)
  await story('reading')
  for (const [mode,size] of [['exploratory',15],['observational',14],['contemplative',width === 390 ? 16 : 17]]) {
    await find('[data-profile='+mode+']').click()
    assert.equal(await byId('passage').evaluate(el=>getComputedStyle(el).fontSize),size+'px')
    await layout(page)
  }

  await story('controls')
  await edition('previous')
  const oldHasControls = !!pins.previous.sha256['controls.json']
  assert.equal(await find('.catalog').getAttribute('data-state'), oldHasControls?'loaded':'unavailable')
  assert.equal(await byId('specimen').locator('button').count(),oldHasControls?10:0)
  await edition('current')
  const buttons = byId('strip').locator('button')
  const toggle = buttons.nth(0)
  assert.ok(await buttons.nth(1).isDisabled())
  assert.ok(await buttons.evaluateAll(nodes=>nodes.every(n=>n.offsetWidth>=44 && n.offsetHeight>=44)))
  await toggle.focus()
  await press('Enter')
  assert.equal(await toggle.getAttribute('aria-label'),'一時停止')
  await press('Space')
  assert.equal(await toggle.getAttribute('aria-label'),'再生')
  await press('Tab')
  assert.ok(await focus(buttons.nth(2)),'Tab should skip disabled previous')
  await press('Enter')
  assert.ok(await buttons.nth(1).isEnabled())
  await press('Enter')
  assert.ok(await buttons.nth(2).isDisabled())
  assert.equal(await find('.icons svg').count(),7)

  await story('forms')
  const title = '橋の上から見た夕暮れ' + 'x'.repeat(150)
  await find('[name=title]').fill(title)
  await press('Tab')
  assert.ok(await focus(find('[name=place]')))
  await find('[name=place]').selectOption({label:'地図'})
  await press('Tab')
  assert.ok(await focus(find('form [type=submit]')))
  await press('Enter')
  assert.equal(await find('form output').textContent(),'地図　/　'+title)
  await layout(page)
  await press('Tab')
  assert.ok(await focus(find('form [type=reset]')))
  await press('Space')
  assert.equal(await find('form output').textContent(),'')
  await press('Tab')
  assert.ok(await focus(find('footer a').first()))

  await page.emulateMedia({reducedMotion:'no-preference'})
  await story('motion')
  const timer = byId('clock')
  const tick = async () => page.waitForFunction(t=>document.querySelector('.mv-player time').textContent!==t,await timer.textContent())
  const pause = async () => {
    assert.equal(await timer.getAttribute('data-playing'),'false')
    const before = await timer.textContent()
    await page.waitForTimeout(250)
    assert.equal(await timer.textContent(),before)
  }
  await tick()
  await byId('play-toggle').click()
  await pause()
  await byId('play-toggle').click()
  await tick()
  await page.emulateMedia({reducedMotion:'reduce'})
  await find('time[data-playing=false]').waitFor()
  await pause()
  const boat = () => find('.mv-boat').getAttribute('transform')
  const still = await boat()
  await byId('play-toggle').click()
  await tick()
  assert.equal(await boat(),still)
  await byId('reset').click()
  assert.equal(await timer.textContent(),'00:00.0')

  if (width === 390) await page.addInitScript(()=>Object.defineProperty(document,'fullscreenEnabled',{value:false}))
  await story('fullscreen')
  await byId('scene').evaluate(node=>{ window.originalScene=node })
  const expand = await byId("fullscreen").boundingBox()
  assert.ok(expand.x >= 0 && expand.x + expand.width <= width)
  await byId('fullscreen').click()
  await find('.mv-player.big').waitFor()
  if (width===390) assert.equal(await find('dialog[open]').count(),1)
  else assert.ok(await page.evaluate(()=>document.fullscreenElement===window.originalScene))
  await press('Escape')
  await find('.mv-home .mv-player:not(.big)').waitFor()
  assert.ok(await byId('scene').evaluate(node=>node === window.originalScene))
  assert.ok(await byId('fullscreen').evaluate(node=>node === document.activeElement))
  await story('changes')
  assert.equal(await find('.catalog tbody tr').count(),7)
  await page.close()
  console.log('PASS interactions',width,'px')
}

async function inspect() {
  const page = await open(390)
  await page.goto(base+'verification/index.html')
  const previous = page.locator('#view button[value=previous]')
  await previous.click()
  assert.match(await page.locator('#source').getAttribute('href'),/-previous.png$/)
  await page.locator('#kind button[value=forms]').click()
  await page.locator('#shot[src^=forms-]').waitFor()
  if (!pins.previous.sha256['controls.json']) {
    assert.equal(await previous.isVisible(),false)
    assert.equal(await page.locator('#result').getAttribute('data-status'),'new')
  }
  await page.locator('#width button[value="390"]').click()
  await page.locator('#shot[src^=forms-390-]').waitFor()
  await page.locator('#tone button[value=night]').click()
  await page.locator('#shot[src="forms-390-night-current.png"]').waitFor()
  await page.locator('#shot').evaluate(img=>img.decode())
  await layout(page)
  await page.close()
}
try {
  const page = await open(1440)
  await page.goto(base+'?path=/story/vivia--overview')
  const frame = page.frameLocator('#storybook-preview-iframe')
  await frame.locator('.catalog[data-ready=true]').waitFor()
  await frame.locator('.chapters a').first().click()
  await frame.getByTestId('token-count').waitFor()
  await page.close()
  for (const width of [390,1440]) await interactions(width)
  rmSync(evidence,{force:true,recursive:true})
  rmSync(reportDir,{force:true,recursive:true})
  try {
    const report = await compareVisuals(browser,base,evidence)
    assert.equal(report.rows.length,28)
    console.log('VISUAL', JSON.stringify({...report,rows:undefined}))
  } finally {
    // Keep the viewer downloadable even if changes block deployment.
    if (existsSync(evidence+'/report.json')) {
      publishReport(evidence,reportDir)
      copyFileSync(reportDir+'/index.html',evidence+'/index.html')
    }
  }
  await inspect()
  assert.deepEqual(errors,[])
  console.log('PASS manager, asset digests and comparison viewer')
} finally {
  await browser.close()
  close()
}
