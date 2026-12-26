function tokens(root) {
  const style = getComputedStyle(document.documentElement)
  const get = name => style.getPropertyValue('--vds-interface-' + name).trim()
  const row = (name, label) => `<div class="token-row"><code>${label}</code>
    <span style="--value:var(--vds-interface-${name})"></span><output>${get(name)}</output></div>`
  // Computed style can resolve custom properties without enumerating them.
  const {sheet} = root.closest('vivia-catalog').querySelector('link[href$="/interface.css"]')
  const keys = [...sheet.cssRules].flatMap(rule => Array.from(rule.style ?? []))
    .filter(key => key.startsWith('--vds-interface-')).sort()
  const count = keys.length
  root.innerHTML = `<div class="panel tokens">
    <h2>余白 <small>Spacing</small></h2>
    ${['micro','related','group','panel','section'].map(k => row('space-'+k,k)).join('')}
    ${row('target','target')}
    <h2>角の丸み <small>Radius</small></h2>
    <div class="shapes">${['content','input','panel','floating','icon'].map(k =>
      `<div><span style="border-radius:var(--vds-interface-radius-${k})"></span><code>${k}</code>
        <small>${get('radius-'+k)}</small></div>`).join('')}</div>
    <details><summary>すべての定義を見る（<span data-testid="token-count">${count}</span>）</summary>
    <dl>${keys.map(key=>
      `<dt>${key.slice(16)}</dt><dd>${style.getPropertyValue(key)}</dd>`).join('')}</dl></details></div>`
}

function reading(root) {
  const passage = '水面に映る街の灯りは、風が止むと一本ずつほどけていった。橋を渡り切るころ、川の向こうの小さな窓で、誰かが本を閉じた。'
  const next = 'ずっと同じ景色を見ていたつもりでも、ふと顔を上げると、さっきまでは見えなかった道がある。もう少しだけ、その先まで歩いてみる。'
  root.innerHTML = `<article class="panel reading"><h2>川沿いの道</h2>
    <div class="profiles" role="group" aria-label="文字の設定">
      ${[['contemplative','読む'],['exploratory','探す'],['observational','観察する']].map(([key,name]) =>
        `<button type="button" data-profile="${key}">${name}</button>`).join('')}
    </div>
    <div class="sample-text" data-testid="passage"><p>${passage}</p><p>${next}</p>
      <p>16:42　橋のたもと　3,048 歩</p>
      <p>記録の目印　<span>riverside/walk/observations/2026/late-afternoon/light-on-the-water/under-the-bridge</span></p>
    </div>
    <output class="type-info"></output></article>`
  const sample = root.querySelector('.sample-text')
  const select = selected => {
    const prefix = '--vds-interface-profiles-' + selected + '-'
    for (const key of ['font','body','leading','measure','tracking'])
      sample.style.setProperty('--sample-'+key,'var('+prefix+key+',normal)')
    sample.dataset.mode = selected
    const css = getComputedStyle(sample)
    root.querySelector('.type-info').textContent = selected + '　/　' + css.fontSize + '　/　行の高さ ' + css.lineHeight
    root.querySelectorAll('[data-profile]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.profile===selected))
  }
  root.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>select(b.dataset.profile))
  select('contemplative')
}

function controls(root, {control,setIcon}) {
  root.innerHTML = `<div class="panel world-stage">
    <h2>再生と移動</h2><div class="button-row" data-testid="strip"></div>
    <p role="status"></p><h2>アイコン <small>7 種</small></h2><div class="icons"></div>
    <p class="note">Tab で移動し、Enter または Space で実行できます。先頭のとき「前へ」は無効です。</p></div>`
  let index = 0, running = false
  const toggle = control('再生','play',()=>{running=!running; render()})
  const prev = control('前へ',null,()=>{index--; render()})
  const next = control('次へ',null,()=>{index++; render()})
  root.querySelector('.button-row').append(toggle,prev,next)
  const status = root.querySelector('[role=status]')
  function render() {
    prev.disabled = index === 0
    next.disabled = index === 2
    setIcon(toggle,running ? '一時停止' : '再生',running ? 'pause' : 'play')
    status.textContent = ['河口','橋の上','灯台'][index]+'　'+(index+1)+' / 3　'+ (running ? '再生中':'停止中')
  }
  render()
  for (const [icon,label] of Object.entries({play:'再生',pause:'一時停止',history:'履歴',reset:'リセット',up:'上へ',down:'下へ',close:'閉じる'})) {
    const item = document.createElement('div')
    const button = control(label+'の見本',icon,()=>{
      root.querySelectorAll('.icons button').forEach(b => b.setAttribute('aria-pressed',b===button))
      root.querySelector('.note').textContent = '選択中　'+label+'　/　'+icon
    })
    button.setAttribute('aria-pressed','false')
    item.append(button,document.createTextNode(label))
    root.querySelector('.icons').append(item)
  }
}

function forms(root) {
  root.innerHTML = `<form class="panel form">
    <h2>しおりを作る</h2>
    <label>見出し<input required class="vv-input" name="title" value="夕暮れの川辺" maxlength="180"></label>
    <label>表示先<select name="place" class="vv-select"><option>書架</option><option>地図</option><option>散策</option></select></label>
    <div class="button-row"><button class="vv-button vv-primary" type="submit">反映<span class="vv-sr-only">して確認</span></button>
      <button class="vv-button" type="reset">元に戻す</button>
      <button class="vv-button" disabled type="button">保存</button></div>
    <output role="status"></output><p class="note">この作例では入力内容を保存・送信しません。</p>
  </form>`
  const form = root.querySelector('form')
  const out = form.querySelector('output')
  form.onsubmit = event => {
    event.preventDefault()
    const data = new FormData(form)
    out.textContent = data.get('place') + '　/　' + data.get('title')
  }
  form.onreset = () => { out.textContent = '' }
}

export function renderSample(root,kind,ui) {
  return {tokens,reading,controls,forms}[kind](root,ui)
}
