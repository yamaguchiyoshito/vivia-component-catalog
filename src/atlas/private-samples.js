import './private-samples.css'

import {screens as syntheticScreens} from './model.js'

// These studies use authored examples and hold all state inside one mounted view.
const observations = [
  ['06', '音の少ない場所を探している', '昼の森。橋の手前で立ち止まると、水の音がよく聞こえた。'],
  ['13', '音の差が、歩く速さを変える', '駅の階段。足音の響きが変わる踊り場で、自然に歩みが緩んだ。'],
  ['27', '音の境目で、風景を見直している', '雨上がり。石畳から土の道に移ると、視線が足元の草に向かった。']
]

const hills = `<svg class="vs-hills" viewBox="0 0 480 110" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 92Q70 72 138 78T255 64Q305 38 355 49T480 29V110H0" fill="currentColor" opacity=".18"/>
  <path d="M0 101Q118 89 212 78T327 73Q389 67 427 53T480 51V110H0" fill="currentColor" opacity=".25"/>
  <path d="M0 110Q105 90 185 95T326 94Q427 70 480 75V110" fill="currentColor" opacity=".48"/>
  <path d="M368 33l5 1 5-4m7-5 4 1 5-3m-53 23 5 1 5-3" fill="none" stroke="currentColor" stroke-width="1.6"/>
</svg>`

function timeline(view, signal) {
  view.innerHTML = `<div class="vs-row">
    <span class="vs-meta">五月の観察</span>
    <div role="group" aria-label="記録を読む日" class="vs-tabs">
      ${observations.map(([day],i)=>`<button type="button" data-day="${i}">${Number(day)}日${i === 2 ? '・最新' : ''}</button>`).join('')}
    </div>
  </div>
  <div class="vs-sheet" aria-live="polite" aria-atomic="true"></div>`
  const days = view.querySelectorAll('[data-day]')
  function select(index) {
    days.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)))
    view.querySelector('.vs-sheet').innerHTML = `
      <div class="vs-row vs-meta"><span>${index < 2 ? '過去の仮説・閲覧のみ' : '最新の仮説'}</span><span>手がかり ${index + 1}件</span></div>
      <h4>${observations[index][1]}</h4>
      ${observations.slice(0, index + 1).map(([d, , text]) =>
        `<div class="vs-entry"><span class="vs-meta">05 / ${d}</span><span>${text}</span></div>`).join('')}`
  }
  days.forEach((button, i) => button.addEventListener('click', () => select(i), {signal}))
  select(2)
}

function review(view, signal) {
  const candidates = [
    {title: observations[2][1], note: observations[2][2], status: '未確認'},
    {title: '光の傾きが時間を知らせる', note: '午後の窓辺。本に落ちる影の長さで、お茶の時間に気づいた。', status: '保留'}
  ]
  const options = {
    未確認: [['保留する', '保留'], ['承認する', '承認済み']],
    保留: [['再開する', '未確認']],
    承認済み: [['見直す', '未確認']]
  }
  view.innerHTML = `<div class="vs-notebook">
    <div role="group" aria-label="関心の候補" class="vs-candidates">
      <div class="vs-meta">関心の候補　2件</div>
      ${candidates.map(({title}) => `<button type="button"><span class="vs-meta"></span>${title}</button>`).join('')}
    </div>
    <div class="vs-sheet">
      <span class="vs-meta" role="status"></span><h4></h4>
      <details><summary>手がかりになった記録</summary><p></p></details>
      <div class="vs-actions"></div>
    </div>
  </div>`
  const items = view.querySelectorAll('.vs-candidates button')
  const detail = view.querySelector('.vs-sheet')
  const actions = detail.querySelector('.vs-actions')
  function choose(i) {
    const current = candidates[i]
    items.forEach((button, n) => {
      button.setAttribute('aria-pressed', String(n === i))
      button.querySelector('span').textContent = candidates[n].status
    })
    detail.querySelector('[role=status]').textContent = '候補 0' + (i + 1) + '　' + current.status
    detail.querySelector('h4').textContent = current.title
    detail.querySelector('p').textContent = current.note
    const choices = options[current.status]
    actions.innerHTML = choices.map(([label], n) =>
      `<button class="${n === choices.length - 1 ? 'vs-primary' : ''}" type="button">${label}</button>`).join('')
  }
  let active = 0
  items.forEach((button, i) => button.addEventListener('click', () => {
    active = i
    detail.querySelector('details').open = false
    choose(i)
  }, {signal}))
  actions.addEventListener('click', e => {
    const index = [...actions.children].indexOf(e.target)
    if (index < 0) return
    const item = candidates[active]
    item.status = options[item.status][index][1]
    choose(active)
    actions.firstElementChild.focus({preventScroll:true})
  }, {signal})
  choose(active)
}

function preview(view, signal) {
  view.innerHTML = `<div class="vs-sheet">
    <div class="vs-row vs-meta"><span>回答 01</span><span>質問は対象外</span></div>
    <h4>霧はどこに残るか</h4>
    <p>朝日が差すと、尾根の先から輪郭が現れる。谷底には、まだ白い帯が残っている。</p>
    <div class="vs-plate">${hills}<span>図 1　夜明けの稜線</span></div>
    <div class="vs-row">
      <button type="button" class="vs-figure">図を外す</button>
      <button class="vs-primary" type="button">内容を確認する</button>
    </div>
  </div>
  <div role="status" class="vs-result"></div>`
  const plate = view.querySelector('.vs-plate')
  const action = view.querySelector('.vs-figure')
  const check = view.querySelector('.vs-primary')
  const note = view.querySelector('[role=status]')
  function update(checked) {
    note.textContent = (checked ? '確認済み　' : '転記予定　') + '本文 1件・図 ' + (plate.hidden ? 0 : 1) + '件' +
      (checked ? '。この作例では送信しません。' : '')
  }
  action.addEventListener('click', () => {
    plate.hidden = !plate.hidden
    action.textContent = plate.hidden ? '図を戻す' : '図を外す'
    update(false)
  }, {signal})
  check.addEventListener('click', () => update(true), {signal})
  update(false)
}

function kindle(view, signal) {
  const passages = [
    ['12', '朝の港には、潮と町の匂いが半分ずつ漂っている。'],
    ['38', '灯台の光は、消えている間にも向きを変える。'],
    ['64', '海図の端を折ると、帰り道が隠れた。']
  ]
  view.innerHTML = `<div class="vs-row">
    <h4>『島の灯をたどる』</h4>
    <div class="vs-actions">
      <button type="button">全件除外</button><button type="button">全件選択</button>
    </div>
  </div>
  <div class="vs-sheet">
    ${passages.map(([page,text], i) => `<label class="vs-passage">
      <input type="checkbox" ${i !== 1 ? 'checked' : ''}><span><span class="vs-meta">p. ${page}</span>${text}</span>
    </label>`).join('')}
  </div>
  <label class="vs-consent"><input type="checkbox">取得総数が不明のため、内容を確認しました</label>
  <span class="vs-meta" role="status"></span>
  <div class="vs-result" hidden></div>`
  const picks = [...view.querySelectorAll('.vs-passage input')]
  const accepted = view.querySelector('.vs-consent input')
  const result = view.querySelector('.vs-result')
  const note = view.querySelector('[role=status]')
  function show() {
    const selected = passages.filter((_,i) => picks[i].checked)
    result.hidden = !accepted.checked || !selected.length
    result.textContent = result.hidden ? '' : selected.map(([p,line]) => 'p. ' + p + '　' + line).join('\n')
    note.textContent = selected.length + '件選択　' + (!selected.length ? '引用を選んでください' :
      accepted.checked ? '転記予定の本文' : '内容を確認すると本文を表示します')
  }
  view.querySelectorAll('button').forEach((button, i) => button.addEventListener('click', () => {
    picks.forEach(el => {el.checked = i === 1})
    accepted.checked = false
    show()
  }, {signal}))
  view.addEventListener('change', e => {
    if (e.target !== accepted) accepted.checked = false
    show()
  }, {signal})
  show()
}

const studies = {
  'app-timeline': timeline, 'app-review': review,
  'capture-preview': preview, 'capture-kindle': kindle
}

export function renderSynthetic(root, id, signal) {
  const sample = syntheticScreens.find(s => s.id === id)
  if (!sample) throw new Error('未登録の作例です')
  const notebook = sample.product === 'app'
  const panel = document.createElement('div')
  panel.className = 'vs-sample ' + (notebook ? 'vs-app' : 'vs-capture')
  panel.dataset.tone = root.dataset.tone === 'night' ? 'night' : 'day'
  const heading = notebook ? '関心の手帖' : id === 'capture-preview' ? '転記プレビュー' : 'Kindle 読書ノート'
  panel.innerHTML = `<div class="vs-band">
    ${notebook ? hills : ''}
    <div><span class="vs-eyebrow">${notebook ? 'Field notes' : 'Capture'}</span><h3>${heading}</h3></div>
    <span class="vs-tag">合成例</span>
  </div>
  <div class="vs-work"></div>
  <div class="vs-disclosure">架空の内容です。通信・保存・転記は行いません。</div>`
  studies[id](panel.querySelector('.vs-work'), signal)
  root.replaceChildren(panel)
}
