import assert from 'node:assert/strict'
import {screens, screenId} from '../src/atlas/model.js'

// Each interaction must change an observable result, not merely dispatch a click.
const reader = {
  async shidoku(find, press) {
    const passage = find('.vr-page p')
    const initial = await passage.textContent()
    await press('toggle')
    assert.ok((await passage.textContent()).length > initial.length)
    await press('next')
    assert.notEqual(await passage.textContent(), initial)
    assert.equal(await find('.vr-page h3').count(), 0)
  },
  async rail(find, press) {
    const caption = find('.vr-caption b')
    const station = await find('.vr-station').nth(1).textContent()
    await press(1)
    assert.equal(await caption.textContent(), station + '駅')
  },
  async map(find, press) {
    await press(1)
    await press('toggle')
    const caption = find('.vr-caption')
    const initial = await caption.textContent()
    await press('open0')
    assert.notEqual(await caption.textContent(), initial)
    await press('toggle')
    assert.equal(await find('.vr-node').count(), 4)
  },
  async strata(find, press) {
    const caption = find('.vr-caption')
    const before = await caption.textContent()
    await press(3)
    assert.notEqual(await caption.textContent(), before)
    assert.equal(await find('.vr-band').nth(3).getAttribute('aria-pressed'), 'true')
  },
  async zukan(find, press) {
    await press('dense')
    assert.equal(await find('.vr-card').count(), 6)
    const title = await find('.vr-card strong').last().textContent()
    await press(5)
    assert.equal(await find('.vr-page h3').textContent(), title)
    await press('toggle')
    await press('wide')
    assert.equal(await find('.vr-card').count(), 4)
  },
  async wandering(find, press) {
    const word = find('.vr-float')
    const before = await word.textContent()
    await press('next')
    assert.notEqual(await word.textContent(), before)
    await press('prev')
    assert.equal(await word.textContent(), before)
  },
  async rain(find, press) {
    const dim = () => find('.vr-rain-title').evaluateAll(nodes => nodes.filter(n => +getComputedStyle(n).opacity < 1).length)
    assert.equal(await dim(), 0)
    await press(2)
    assert.ok(await dim() > 0)
    await press(0)
    assert.equal(await dim(), 0)
  },
  async ripple(find, press) {
    const words = find('.vr-impact')
    const before = await words.textContent()
    await press('next')
    assert.notEqual(await words.textContent(), before)
    assert.ok(await find('.vr-wave').count() > 0)
  },
  async shoreline(find, press) {
    const initial = await find('.vr-float').textContent()
    await press('next')
    assert.match(await find('.vr-btn').textContent(), /開封/)
    await press('next')
    assert.match(await find('.vr-btn').textContent(), /海へ戻す/)
    await press('next')
    assert.notEqual(await find('.vr-float').textContent(), initial)
  },
  async sky(find, press) {
    await press(1)
    await press(3)
    assert.equal(await find('.vr-star[aria-pressed=true]').count(), 2)
    assert.equal(await find('polyline').evaluate(line => line.points.length), 2)
    await press('clear')
    assert.equal(await find('.vr-star[aria-pressed=true]').count(), 0)
  },
  async galaxy(find, press) {
    const stars = find('.vr-galaxy circle')
    const latest = await stars.count()
    await press(0)
    assert.ok(await stars.count() < latest)
    await press(2)
    assert.equal(await stars.count(), latest)
  },
  async fog(find, press) {
    const text = find('.vr-mist-trigger span')
    const initial = await text.textContent()
    await press('toggle')
    assert.equal(await text.textContent(), initial)
    assert.ok(await find('.vr-clear').isVisible())
    await press('toggle')
    assert.notEqual(await text.textContent(), initial)
  },
  async garden(find, press) {
    await press(2)
    assert.equal(await find('.vr-caption b').textContent(), await find('.vr-node').nth(2).textContent())
    assert.match(await find('.vr-caption').textContent(), /記事.*日前/)
  },
  async shoka(find, press) {
    await press(2)
    assert.equal(await find('.vr-slip b').textContent(), await find('.vr-book').nth(2).textContent())
  },
  async trail(find, press) {
    const quote = find('.vr-quote')
    const start = await quote.textContent()
    await press('next')
    assert.notEqual(await quote.textContent(), start)
    await press('prev')
    assert.equal(await quote.textContent(), start)
  },
  async islands(find, press) {
    const candidate = find('.vr-tile').last()
    const initial = await candidate.textContent()
    await press('next')
    assert.notEqual(await candidate.textContent(), initial)
    await press('toggle')
    assert.match(await find('.vr-caption').textContent(), /接続/)
    await press('toggle')
    assert.equal(await find('[data-vr-key=toggle]').getAttribute('aria-pressed'), 'false')
  },
  async discovery(find, press) {
    const titles = find('.vr-pair h3')
    const before = await titles.allTextContents()
    const question = find('.vr-question')
    assert.equal(before.length,2)
    assert.ok(await find('[data-vr-key=prev]').isDisabled())
    assert.equal(await find('.vr-pair').evaluate(e=>e.style.getPropertyValue('--approach')),'2400ms')
    const gap=find('.vr-gap')
    assert.equal(await gap.evaluate(el=>{
      const [wait]=el.getAnimations()
      wait.currentTime=1200
      return getComputedStyle(el).visibility
    }),'hidden')
    await find('.vr-pair').evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished)))
    assert.ok(await gap.isVisible())
    assert.ok(await question.isHidden())
    const position = await titles.first().boundingBox()
    await press('collide')
    assert.deepEqual(await titles.allTextContents(),before)
    assert.equal((await titles.first().boundingBox()).y,position.y)
    assert.ok(await question.isVisible())
    assert.match(await question.textContent(),/かみ合わない/)
    await press('next')
    assert.equal(await find('.vr-pair').evaluate(e=>e.style.getPropertyValue('--approach')),'900ms')
    assert.ok(await question.isHidden())
    assert.notDeepEqual(await titles.allTextContents(),before)
    await press('prev')
    assert.deepEqual(await titles.allTextContents(),before)
    assert.equal(await find('.vr-pair').evaluate(e=>e.style.getPropertyValue('--approach')),'0ms')
  },
  async observe(find, press) {
    await press('long')
    assert.equal(await find('.vr-chart time').count(), 7)
    await press('short')
    assert.equal(await find('.vr-chart time').count(), 3)
  }
}

const products = {
  async cover(find) {
    const motion = find('.vl-motion')
    await motion.scrollIntoViewIfNeeded()
    await find('.vl-cover[data-play=true]').waitFor()
    await motion.click()
    assert.equal(await find('.vl-cover').getAttribute('data-play'), 'false')
    await motion.click()
    await find('.vl-cover[data-play=true]').waitFor()
    await find('[data-vl-go=routes]').click()
    assert.equal(await find('[data-vl-choice]').count(), 2)
    await find('.vl-back').click()
    assert.ok(await find('.vl-cover').isVisible())
  },
  async routes(find) {
    const choice = find('[data-vl-choice=rain]')
    const other = find('[data-vl-choice=shidoku]')
    await choice.click()
    assert.ok(await choice.locator('.vl-example').isVisible())
    await other.click()
    assert.equal(await choice.getAttribute('aria-expanded'), 'false')
    assert.ok(await other.locator('.vl-example').isVisible())
  },
  async install(find) {
    for (const open of [true, false]) {
      await find('.vl-details').click()
      assert.equal(await find('.vl-steps').isVisible(), open)
    }
  },
  async 'app-timeline'(find) {
    for (const i of [0, 1, 2]) {
      await find('[data-day]').nth(i).click()
      assert.equal(await find('.vs-entry').count(), i + 1)
    }
  },
  async 'app-review'(find) {
    for (const [action, expected] of [['保留する','保留'],['再開する','未確認'],['承認する','承認済み'],['見直す','未確認']]) {
      await find('.vs-actions button').filter({hasText:action}).click()
      assert.ok((await find('[role=status]').textContent()).endsWith(expected))
    }
  },
  async 'capture-preview'(find) {
    const body = await find('.vs-sheet p').textContent()
    for (const count of [0, 1]) {
      await find('.vs-figure').click()
      assert.equal(await find('.vs-plate').isVisible(), Boolean(count))
      assert.equal(await find('.vs-sheet p').textContent(), body)
      await find('.vs-primary').click()
      assert.ok((await find('[role=status]').textContent()).includes('図 ' + count + '件'))
    }
  },
  async 'capture-kindle'(find) {
    const approval = find('.vs-consent input')
    const result = find('.vs-result')
    assert.ok(await result.isHidden())
    await approval.check()
    assert.ok(await result.isVisible())
    await find('.vs-passage input').first().uncheck()
    assert.ok(!await approval.isChecked())
    assert.ok(await result.isHidden())
    await find('button').filter({hasText:'全件選択'}).click()
    assert.equal(await find('.vs-passage input:checked').count(), 3)
  }
}

export async function exerciseScreens(browser, base, width) {
  const context = await browser.newContext({
    viewport:{width, height:940}, locale:'ja-JP', reducedMotion:'no-preference', serviceWorkers:'block'
  })
  const failures = []
  try {
    // No public product embeds, uploads, or remote dependencies in the sample itself.
    await context.route('**/*', route => {
      const req = route.request()
      if (req.url().startsWith(base) && req.method() === 'GET') return route.continue()
      failures.push('unexpected request ' + req.method() + ' ' + new URL(req.url()).origin)
      return route.abort()
    })
    await context.routeWebSocket('**/*', socket => {
      failures.push('unexpected WebSocket')
      return socket.close()
    })
    context.on('response', r => { if (r.status() >= 400) failures.push(r.status()+' '+r.url()) })
    const page = await context.newPage()
    page.on('pageerror', e => failures.push(e.message))
    page.setDefaultTimeout(10000)
    assert.deepEqual(screens.map(s=>s.id).sort(), Object.keys({...products,...reader}).sort())
    for (const {id, product, title} of screens) {
      try {
        await page.goto(base + 'iframe.html?viewMode=story&id=' + screenId(id))
        const demo = page.locator('.atlas[data-ready=true] .at-demo')
        await demo.waitFor()
        const find = selector => demo.locator(selector)
        const checkLayout = async () => assert.ok(await page.evaluate(() =>
          document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow')
        await checkLayout()
        if (product === 'reader') {
          assert.equal(await find('.vr-top b').textContent(), title)
          await reader[id](find, key => find('[data-vr-key="'+key+'"]').click())
        } else {
          await products[id](find)
        }
        await checkLayout()
        assert.equal(context.pages().length, 1)
        assert.deepEqual(failures, [])
      } catch (e) {
        throw new Error(screenId(id) + ' at ' + width + 'px: ' + [...failures, e.message].join(' / '), {cause:e})
      }
    }
    console.log('PASS', screens.length, 'screen interactions', width, 'px')
  } finally {
    await context.close()
  }
}
