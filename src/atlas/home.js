import {environment} from './runtime.js'
import {brands,studies,levels,byId,legacy,storyId,address} from './model.js'
import './atlas.css'

export const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const jump = (id,txt,cls='')=>`<a href="${address(id)}" target="_top" class="${cls}">${txt}</a>`
const ordinal = n=>String(n).padStart(2,'0')
const first = ['cover','rain','galaxy','app-timeline','map','capture-preview','routes','shoka','garden']
const featured = id=> first.includes(id)?first.indexOf(id):first.length
const intro = ['色・余白・文字・動きの基準を、現在と前の配布版で見比べる。',
  '配布されている操作部品を、キーボードやタッチで試す。',
  '製品の画面で、一つの部品の操作と状態の変化を確かめる。',
  '同じ目的を、違う画面ではどう実現しているか。',
  '時間、距離、つながりを、二つの風景で見比べる。',
  '画面を選んで、部品の動きや風景の変化を試す。',
  '入口から次の行動へ。複数の画面を順にたどる。']

export function gallery(root) {
  root.innerHTML=`<div class="at-index">
    <nav class="at-levels" aria-label="7つの分類">${levels.map((name,i)=>
      `<button type="button" data-level="${i+1}"><small>${ordinal(i+1)}</small>${name}</button>`).join('')}</nav>
    <div class="at-top">
      <div><h1></h1><p></p></div>
      <label class="at-search"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><circle cx="10" cy="10" r="6.6"/><path d="m15 15 6 6"/></svg>
        <input type="search" placeholder="雨景、光、抜粋…" aria-label="選択中の分類を検索" autocomplete="off"></label>
    </div>
    <div class="at-chooser">
      <div class="at-filter" role="group" aria-label="製品で絞り込む">${Object.entries({all:'すべて',...brands}).map(([slug,t])=>
        `<button type="button" data-product="${slug}">${t}</button>`).join('')}</div>
      <output aria-live="polite"></output>
    </div>
    <div class="at-grid"></div>
    <p class="at-scope">LP・Reader は公開サイトを直接表示します。Capture は拡張機能の画面に架空の下書きを表示します。App はローカル版で操作できます。</p>
  </div>`
  const one=s=>root.querySelector(s)
  const search=one('input')
  let complete=false
  let level=6,product='all'
  const lower=s=>s.normalize('NFKC').toLowerCase()
  function list(){
    one('h1').textContent=levels[level-1]+'から探す'
    one('.at-top p').textContent=intro[level-1]
    const q=lower(search.value).trim().split(/\s+/)
    const items=level<=2?legacy.filter(l=>l[2]===level).map(([id,title])=>({id,title,items:[],summary:intro[level-1]}))
      : studies.filter(s=>s.level===level)
    if(level===6 && product==='all' && !search.value) items.sort((a,b)=>featured(a.id)-featured(b.id))
    const relevant=items.filter(item=>{
      const words=lower([item.title,item.summary,item.id,...item.items.flatMap(i=>{
        const s=byId[i]; return [s.title,s.id,s.expression,s.component,s.summary,s.action,brands[s.product]]
      })].join(' '))
      return q.every(term=>words.includes(term))
    })
    const filter=(b,s)=>b==='all'||s.items.some(i=>byId[i].product===b)
    const rows=relevant.filter(s=>filter(product,s))
    for(const b of root.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed',b.dataset.level==level)
    for(const b of root.querySelectorAll('[data-product]')){
      b.setAttribute('aria-pressed',b.dataset.product===product)
      b.disabled=!relevant.some(s=>filter(b.dataset.product,s))&&b.dataset.product!=='all'&&b.dataset.product!==product
    }
    one('.at-filter').hidden=level<=2
    one('output').textContent=rows.length+' / '+items.length+' 件'
    one('.at-grid').innerHTML=rows.map(s=>{
      const primary=byId[s.items[0]]
      const id=primary?storyId(s):'vivia--'+s.id
      const localOnly=primary&&primary.product==='app'
      const thumb=primary && (!localOnly || complete) && !import.meta.env.DEV ?
        `<div class="at-image"><img src="./previews/${primary.id}.jpg" alt="" loading="lazy"></div>`:
        `<div class="at-symbol" aria-hidden="true">${({tokens:'Aa　44',reading:'読む。',motion:'◷',controls:'◁　Ⅱ　▷',forms:'☑',fullscreen:'⛶'})[s.id]??(localOnly?'ローカル版':esc(s.title))}</div>`
      const label=primary?[...new Set(s.items.map(i=>brands[byId[i].product]))].join(' · '):'vivia-ui'
      const desc=level===6?primary.expression+'　/　'+primary.component:primary?s.summary:({
        tokens:'間隔・角丸・操作領域と全44変数',reading:'読む・探す・観察するための書体',motion:'可視時間・動きの抑制・一時停止',
        controls:'7種のアイコン、無効化、読み上げ名',forms:'入力・選択・反映・リセット',fullscreen:'全画面・Esc・フォーカスの復帰'
      })[s.id]
      return jump(id,thumb+`<span class="at-caption"><small>${label}</small>
        <b>${esc(s.title)} <i aria-hidden="true">↗</i></b><span>${esc(desc)}</span></span>`,'at-card')
    }).join('') || '<div class="at-none">該当する作例はありません。<button type="button">絞り込みを解除</button></div>'
    one('.at-none button')?.addEventListener('click',()=>{search.value='';product='all';list();search.focus()})
  }
  root.querySelectorAll('[data-product]').forEach(b=>b.onclick=()=>{product=b.dataset.product;list()})
  root.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{level=+b.dataset.level;product='all';search.value='';list()})
  search.oninput=list
  list()
  environment.then(mode=>{
    if(!mode.local || !root.isConnected) return
    complete=mode.complete
    one('.at-scope').textContent=complete?'4製品の実装を使用。App・Capture は架空のデータで動作し、外部への転記は行いません。':'LP・Reader の検証版を表示しています。Capture は拡張機能の画面を使い、App はローカルの4製品版で開けます。'
    list()
  })
}
