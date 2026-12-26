import pins from '../ui.lock.json'
import { renderMotion } from './motion.js'
import { renderSample } from './samples.js'
import './catalog.css'

const chapters = {
  tokens: ['余白と形', 'Foundation', '余白、角の丸み、操作領域を実寸で比べます。'],
  reading: ['文字と長文', 'Typography', '同じ文章を、読む、探す、観察するための3つの書体設定で試します。'],
  controls: ['ボタンとアイコン', 'Controls', '再生と一時停止を切り替え、アイコンと読み上げ名が一緒に変わる様子を確かめます。'],
  forms: ['入力と選択', 'Forms', '見出しと表示先を指定します。Tab で移動し、無効な操作を飛ばすことも試せます。'],
  motion: ['時計と動き', 'Motion', '川辺の時間は、画面を見ている間だけ進みます。再生、一時停止、リセットを試せます。'],
  fullscreen: ['全画面表示', 'Fullscreen', '右上のボタンで風景を広げます。Esc で元の位置に戻り、同じ時間から操作を続けられます。'],
  changes: ['配布版の比較', 'Releases', '新旧のファイルを照合し、共通の部品と今回加わった部品を区別します。']
}
const keys = Object.keys(chapters)
const address = kind => './?path=/story/vivia--' + kind
const release = slot => 'https://github.com/yamaguchiyoshito/vivia-ui/releases/tag/v' + pins[slot].version
const hasControls = slot => Boolean(pins[slot].sha256['controls.json'])
const number = kind => String(keys.indexOf(kind) + 1).padStart(2, '0')
const themeIcon = {
  day: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  night: '<path d="M20.5 14.3A9 9 0 0 1 9.7 3.5a9 9 0 1 0 10.8 10.8Z"/>'
}
const link = (kind, label) => `<a target="_top" href="${address(kind)}">${label}</a>`
const reportLink = import.meta.env.DEV
  ? '<a class="ink-link" target="_top" href="https://yamaguchiyoshito.github.io/vivia-component-catalog/verification/">公開中の新旧画面を比較する ↗</a>'
  : '<a class="ink-link" target="_top" href="./verification/index.html">新旧の画面を比較する ↗</a>'

function header(kind, slot) {
  const overview = kind === 'overview'
  return `<header class="mast">
    ${link('overview', '<span class="wordmark">vivia<span>.</span></span> <span class="signature">Component catalog</span>')}
    <div class="prefs">
      ${overview || kind === 'changes' ? `<a class="version" href="${release('current')}" target="_blank" rel="noopener">v${pins.current.version} ↗</a>` :
        `<select aria-label="配布版" data-testid="edition">${Object.entries(pins).map(([key, pin]) =>
          `<option value="${key}" ${slot === key ? 'selected' : ''}>${key === 'current' ? '現行' : '前版'} v${pin.version}</option>`).join('')}</select>`}
      <div class="switch" role="group" aria-label="配色">
        ${Object.entries(themeIcon).map(([mode,icon]) =>
          `<button data-tone="${mode}" type="button"><svg aria-hidden="true" viewBox="0 0 24 24">${icon}</svg>${mode === 'day' ? '昼' : '夜'}</button>`).join('')}
      </div>
    </div>
  </header>`
}

function overview(surface, ui, signal, frozen) {
  surface.innerHTML = `<div class="hero">
    <div class="intro"><span class="eyebrow">vivia-ui　/　01 — 06</span>
      <h1>操作と風景の<br>見本帳</h1>
      <p>読む、探す、眺める。<br>vivia. の画面をつくる部品を、昼と夜の風景の中で試せます。</p>
      ${link('changes', '配布版の違いを見る　→')}
    </div>
    <div class="hero-art"></div>
  </div>
  <nav class="chapters" aria-label="作例">${keys.slice(0,6).map(k => link(k,
    `<span class="idx">${number(k)}</span><span><b>${chapters[k][0]}</b><small>${chapters[k][1]}</small></span><i aria-hidden="true">↗</i>`)).join('')}</nav>`
  renderMotion(surface.querySelector('.hero-art'), ui, signal, 'motion', frozen)
}

function changes(surface) {
  const files = Object.keys(pins.current.sha256).filter(name => /\.(css|js)$/.test(name))
  surface.innerHTML = `<div class="release-head">
    <div>${['previous','current'].map(k =>
      `<a href="${release(k)}" target="_blank" rel="noopener">v${pins[k].version} ↗</a>`).join('　→　')}</div>${reportLink}</div>
    <table><thead><tr><th>配布物</th><th>判定</th><th>作例</th></tr></thead><tbody>${files.map(name => {
      const match = pins.previous.sha256[name]
      const kind = ({'fullscreen.js':'fullscreen','interface.css':'tokens','control.js':'controls',
        'control.css':'controls','controls.css':'forms'})[name] || 'motion'
      return `<tr><td><code>${name}</code></td><td>${!match ? '<strong>新規</strong>' : match === pins.current.sha256[name] ? '同一' : '変更'}</td>
        <td>${link(kind,chapters[kind][0])}</td></tr>`
    }).join('')}</tbody></table>
    <p class="note">同一はファイルの SHA-256 が一致したものです。前版にない作例は、現行版のみを掲載しています。</p>`
}

// Each canvas loads just one release. All module URLs are local to the static build.
async function load(slot, root, controls) {
  const base = new URL('./ui/' + slot + '/', document.baseURI)
  const styles = ['interface.css', ...(controls ? ['control.css','controls.css'] : [])]
  const sheets = styles.map(name => new Promise((resolve,reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = new URL(name,base).href
    link.onload = resolve
    link.onerror = () => reject(Error('Missing ' + name))
    root.prepend(link)
  }))
  const names = ['ambient-clock.js','frames.js','fullscreen.js', ...(controls ? ['control.js'] : [])]
  const modules = await Promise.all(names.map(name => import(/* @vite-ignore */ new URL(name,base).href)))
  await Promise.all(sheets)
  return Object.assign({}, ...modules)
}

class Catalog extends HTMLElement {
  connectedCallback() {
    const params = new URLSearchParams(location.search)
    this.tone = (params.get('tone') ?? sessionStorage.getItem('vivia-tone')) === 'night' ? 'night' : 'day'
    this.frozen = params.get('still') === '1'
    this.show(params.get('edition') === 'previous' && !['overview','changes'].includes(this.kind) ? 'previous' : 'current')
  }
  disconnectedCallback() { this.life?.abort() }
  theme(tone) {
    this.tone = this.dataset.theme = tone
    this.querySelectorAll('[data-tone]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tone === tone))
  }
  async show(slot) {
    this.life?.abort()
    this.life = new AbortController()
    const { signal } = this.life
    const kind = this.kind
    const home = kind === 'overview'
    const next = keys[keys.indexOf(kind)+1] || 'overview'
    const needsControls = ['controls','forms'].includes(kind)
    const missing = needsControls && !hasControls(slot)
    this.className = 'catalog'
    Object.assign(this.dataset, {edition:slot, ready:'false', state:'loading'})
    this.innerHTML = `<div class="shell">${header(kind,slot)}
      <main>${home ? '' : `<div class="heading"><span class="eyebrow">${number(kind)}　/　${chapters[kind][1]}</span>
      <h1>${chapters[kind][0]}</h1><p>${chapters[kind][2]}</p></div>`}
      <div data-testid="specimen" class="specimen" aria-live="off"></div></main>
      <footer>${home ? reportLink : link('overview','←　見本帳')}
        ${home ? '<span>vivia.　/　Design System</span>' : link(next, (chapters[next]?.[0] || '見本帳')+'　→')}</footer></div>`
    this.theme(this.tone)
    this.querySelectorAll('[data-tone]').forEach(b => b.onclick = () => {
      this.theme(b.dataset.tone)
      sessionStorage.setItem('vivia-tone',this.tone)
    })
    const choose = this.querySelector('select[data-testid=edition]')
    if (choose) choose.onchange = async () => {
      await this.show(choose.value)
      this.querySelector('select[data-testid=edition]')?.focus()
    }
    const surface = this.querySelector('.specimen')
    try {
      const ui = await load(slot,this, needsControls && !missing)
      if (signal.aborted) return
      if (missing) {
        surface.innerHTML = '<p class="notice" role="status">この版には操作部品がありません。現行版を選ぶと試せます。</p>'
      } else if (home) overview(surface,ui,signal,this.frozen)
      else if (kind === 'changes') changes(surface)
      else if (['motion','fullscreen'].includes(kind)) renderMotion(surface,ui,signal,kind,this.frozen)
      else renderSample(surface,kind,ui)
      Object.assign(this.dataset,{state:missing?'unavailable':'loaded',ready:'true'})
    } catch(error) {
      if (signal.aborted) return
      this.dataset.state = 'error'
      surface.textContent = '配布物を読み込めませんでした。ページを再読み込みしてください。'
      console.error(error)
    }
  }
}
if (!customElements.get('vivia-catalog')) customElements.define('vivia-catalog',Catalog)
export function renderCatalog(kind) {
  const root = document.createElement('vivia-catalog')
  root.kind = kind
  return root
}
