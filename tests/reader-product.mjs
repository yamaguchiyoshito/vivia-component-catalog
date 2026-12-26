import {strict as assert} from 'node:assert'

// Drive the deployed Reader code. Only the clock and the source of chance are
// controlled in the two test contexts. Keep all rendering and events native.
export function init() {
  let seed = 246813579
  // Fog fetches several passages concurrently and draws a fragment as each
  // response arrives. Give each draw the same percentile, independent of order.
  Math.random = location.hash === '#fog' ? () => 0.37 : () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const OriginalDate = Date
  const fixed = OriginalDate.UTC(2026,11,26,6)
  globalThis.Date = new Proxy(OriginalDate,{
    apply: () => new OriginalDate(fixed).toString(),
    construct: (target,args,ctor) => Reflect.construct(target,args.length ? args : [fixed],ctor),
    get: (target,key) => key === 'now' ? () => fixed : Reflect.get(target,key)
  })
}

const ready = {
  shidoku: '.sheet:not([inert]) .quote',
  rail: 'button.back[aria-pressed=true]',
  map: '.big',
  strata: '.strata-select',
  zukan: 'button[title*="昇順"]',
  wandering: '[data-walk-frame]',
  rain: 'canvas#rain',
  ripple: '.word:enabled',
  shoreline: '[data-shore-frame]',
  sky: 'button.sky-star',
  galaxy: 'canvas[aria-label]',
  fog: '.fog-fragment',
  garden: '[data-topic]',
  shoka: '.book.chosen',
  trail: '.route-title',
  islands: '.island-pager',
  discovery: '.discovery-gap:enabled',
  observe: 'select[aria-label="集計期間"]'
}

async function press(locator, state = 'aria-pressed') {
  const item = locator.first()
  if (state) assert.equal(await item.getAttribute(state),'false')
  await item.press('Enter')
  if (state) assert.equal(await item.getAttribute(state),'true')
}

async function turn(panel, subject) {
  const links = panel.locator(subject)
  const before = await links.allTextContents()
  assert.ok(before.length)
  await panel.getByRole('button',{name:'次へ',exact:true}).press('Enter')
  assert.notDeepEqual(await links.allTextContents(),before)
}

const actions = {
  async shidoku(p) {
    await press(p.locator(ready.shidoku),'aria-expanded')
  },
  async rail(p) {
    await press(p.locator('.hits button'),null)
    await p.locator('.back[aria-pressed=false]').waitFor()
    await p.locator('.focus').waitFor()
  },
  async map(p) { await press(p.locator('.big')) },
  async strata(p) {
    const layers = p.locator('.strata-select')
    await press(layers.nth(1))
    assert.equal(await layers.first().getAttribute('aria-pressed'),'false')
  },
  async zukan(p) {
    await press(p.locator(ready.zukan),null)
    await p.locator('button[title*="降順"]').waitFor()
  },
  async wandering(p) {
    assert.ok(await p.locator('[aria-label="後退"]').isDisabled())
    await press(p.locator('[aria-label="前進"]'),null)
    await p.locator('[aria-label="後退"]:enabled').waitFor()
  },
  async rain(p) { await press(p.getByRole('button',{name:'前景',exact:true})) },
  async ripple(p) { await press(p.locator('.word:enabled')) },
  async shoreline(p) {
    const words = p.locator('.shore-word')
    const count = await words.count()
    await press(p.locator('[aria-label="言葉を表示"]'),null)
    await words.nth(count).waitFor()
  },
  async sky(p) {
    const star = p.locator('.sky-star:visible').first()
    await press(star,null)
    assert.equal(await p.locator('.sky-title').textContent(),await star.getAttribute('aria-label'))
    await press(star)
  },
  async galaxy(p) {
    await press(p.locator('[aria-label="ページ名で検索"]'),'aria-expanded')
    await p.locator('input[type="search"]').waitFor()
  },
  async fog(p) {
    await press(p.locator('.fog-fragment:visible'),'aria-expanded')
    await p.locator('.fog-title[href^="#shidoku/"]:visible').first().waitFor()
  },
  async garden(p) { await press(p.locator('[data-topic]')) },
  async shoka(p) { await press(p.locator('button.book').nth(1)) },
  async trail(p) { await turn(p,'.route-title') },
  async islands(p) { await turn(p,'h3 a') },
  async discovery(p) {
    const titles = p.locator('.discovery-stage a')
    const before = await titles.allTextContents()
    assert.equal(before.length,2)
    await press(p.locator('.discovery-nav button').last(),null)
    await p.locator(ready.discovery).waitFor()
    assert.notDeepEqual(await titles.allTextContents(),before)
    assert.ok(await p.locator('.discovery-nav button').first().isEnabled())
  },
  async observe(p) {
    const select = p.locator(ready.observe)
    assert.equal(await select.inputValue(),'7')
    await select.selectOption('30')
    assert.equal(await select.inputValue(),'30')
  }
}

export async function exercise({frame,id,phase}) {
  assert.ok(Object.hasOwn(actions,id),id)
  const panel = frame.locator('main > section#'+id+':not([hidden])')
  if (phase === 'ready') {
    await frame.locator('nav.tabs #link-'+id+'[aria-current=page]').waitFor({state:'attached'})
    await panel.locator(ready[id]+':visible').first().waitFor()
    assert.equal(await frame.locator('main > section:not([hidden])').count(),1)
  } else {
    assert.equal(phase,'act')
    await actions[id](panel)
  }
  await frame.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
}
