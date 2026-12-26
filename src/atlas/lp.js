import './lp.css'

const arrow = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 17 17 3M4 3h13v13"/></svg>'
const choices = [
  {id:'shidoku', title:'試読', subtitle:'一節から読む', photo:'木漏れ日と開いた本',
    description:'気になる一節から前後の文章を開き、左右にめくりながら言葉をたどります。',
    sample:'雨があがった後も、木の下だけは、しばらく雨が降る。'},
  {id:'rain', title:'雨景', subtitle:'降る言葉を眺める', photo:'窓を伝う雨粒と霧の湖',
    description:'風景の中に降ってくる題名を眺め、ふと目にとまった言葉から記事を開きます。',
    sample:'雨あがりの木の下で　　窓辺の時間　　湖に残る音'}
]

const cover = `
  <div class="vl-cover">
    <div class="vl-photo" aria-hidden="true"><img src="./lp/pond.webp" alt=""><i></i></div>
    <div class="vl-head">
      <span class="vl-brand"><img src="./lp/concept-symbol-ivory.svg" alt="">vivia.</span>
      <div class="vl-nav">
        <button type="button" data-vl-go="concept">考え方</button>
        <button type="button" data-vl-go="routes">読む</button>
        <button type="button" data-vl-go="install">転記する</button>
      </div>
    </div>
    <div class="vl-title">
      <em lang="en">morethan5</em>
      <h3>五感の、<br>その先へ。</h3>
      <p>vivia. は、日々の気づきを書き留め、<br>思いがけない言葉に出会い直す場所です。</p>
      <div class="vl-cta">
        <button type="button" data-vl-go="shidoku">一節を試しに読む${arrow}</button>
        <button type="button" data-vl-go="rain">雨景を開く${arrow}</button>
      </div>
    </div>
    <div class="vl-foot">
      <button type="button" class="vl-scroll" data-vl-go="concept" aria-label="考え方を読む"><span aria-hidden="true">↓</span> Scroll</button>
      <button type="button" class="vl-motion"><span></span><svg viewBox="0 0 20 20" aria-hidden="true"><path/></svg></button>
    </div>
  </div>`

const routes = `
  <div class="vl-pages">
    <em lang="en">Reader</em><h3>二つの読み方</h3>
    <div class="vl-options">${choices.map(c => `
      <button type="button" data-vl-choice="${c.id}" aria-expanded="false" aria-label="${c.title}　${c.subtitle}">
        <span class="vl-plate"><img src="./lp/reading.webp" alt="${c.photo}"></span>
        <span class="vl-label">${c.title}<span>${c.subtitle}</span>${arrow}</span>
        <span class="vl-description">${c.description}</span>
        <span class="vl-example" hidden><small>作例　／　${c.id === 'rain' ? '題名' : '一節'}</small>${c.sample}</span>
      </button>`).join('')}
    </div>
    <div class="vl-status" role="status"></div>
  </div>`

const concept = `
  <div class="vl-pages vl-pair">
    <div><em lang="en">Concept</em><h3>ひとつの言葉で、<br>見えるものが増える。</h3></div>
    <p>葉脈という言葉を知ると、一枚の葉にいくつもの道が見えてくる。言葉に触れて、世界の見え方が変わる。vivia. はその変化を書き留める場所です。</p>
  </div>`

const install = `
  <div class="vl-pages vl-pair vl-capture">
    <div><em lang="en">Capture</em><h3>気づいた瞬間を、<br>書き留める。</h3></div>
    <div>
      <p>Chrome 拡張「vivia 転記」で、Kindle のハイライトやメモ、ChatGPT の回答と図を、確認してから Cosense の vivia に残せます。</p>
      <button type="button" class="vl-details" aria-expanded="false">転記ツールの導入手順<span aria-hidden="true">＋</span></button>
      <div class="vl-steps" hidden>
        配布用 ZIP と、転記先を編集できる権限が必要です。
        <ol>
          <li>パソコン版 Chrome 116 以降の拡張機能画面を開きます。</li>
          <li>配布元と必要な権限を確認し、展開した拡張機能を読み込みます。</li>
          <li>同じプロファイルで Cosense にログインし、図の保存先を確認します。</li>
          <li>転記する内容と出典を確認してから保存します。</li>
        </ol>
      </div>
    </div>
  </div>`

function selectRoute(page, name) {
  let message = ''
  for (const item of page.querySelectorAll('[data-vl-choice]')) {
    const open = item.dataset.vlChoice === name && item.getAttribute('aria-expanded') !== 'true'
    item.setAttribute('aria-expanded', String(open))
    const example = item.querySelector('.vl-example')
    example.hidden = !open
    if (open) message = example.textContent
  }
  page.querySelector('.vl-status').textContent = message
}

// Light is decorative. Only this sample changes state, without navigating or persisting settings.
function light(page, signal) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const button = page.querySelector('.vl-motion')
  let visible = false, paused = false
  const sync = () => {
    page.dataset.play = String(visible && !document.hidden && !paused && !reduce.matches && !signal.aborted)
    button.hidden = reduce.matches
    button.querySelector('span').textContent = paused ? '光の動きを再開する' : '光の動きを止める'
    button.querySelector('path').setAttribute('d', paused ? 'M6 4v12l9-6Z' : 'M7 4v12M13 4v12')
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  observer.observe(page)
  signal.addEventListener('abort', () => { observer.disconnect(); sync() }, {once:true})
  button.addEventListener('click', () => { paused = !paused; sync() }, {signal})
  document.addEventListener('visibilitychange', sync, {signal})
  reduce.addEventListener('change', sync, {signal})
  sync()
}

export function renderLP(root, id, signal) {
  const sample = document.createElement('div')
  sample.className = 'vl-sample'
  const pages = {cover, routes, install, concept}
  sample.innerHTML = pages[id]
  root.replaceChildren(sample)
  if (id === 'cover') light(sample.querySelector('.vl-cover'), signal)
  let origin
  sample.addEventListener('click', event => {
    const button = event.target.closest('button')
    if (!button) return
    const next = button.dataset.vlGo
    if (next) {
      origin = button
      button.closest('.vl-cover').hidden = true
      const panel = document.createElement('div')
      panel.className = 'vl-panel'
      const choice = choices.some(c => c.id === next)
      panel.innerHTML = '<button type="button" class="vl-back">←　表紙に戻る</button>' + (choice ? routes : pages[next])
      sample.append(panel)
      if (choice) selectRoute(panel,next)
      panel.querySelector('.vl-back').focus()
    } else if (button.matches('.vl-back')) {
      button.closest('.vl-panel').remove()
      sample.querySelector('.vl-cover').hidden = false
      origin.focus()
    } else if (button.matches('[data-vl-choice]')) {
      selectRoute(sample,button.dataset.vlChoice)
    } else if (button.matches('.vl-details')) {
      const open = button.getAttribute('aria-expanded') !== 'true'
      button.setAttribute('aria-expanded',String(open))
      button.querySelector('span').textContent = open ? '−' : '＋'
      sample.querySelector('.vl-steps').hidden = !open
    }
  }, {signal})
}
