import {environment,source} from './runtime.js'
import {studies,byId,brands,screenId,levelName,external,address,storyId} from './model.js'
import {esc} from './home.js'
import lock from '../../products.lock.json'
import '../catalog.css'
import './atlas.css'

const jump=(id,text)=>`<a href="${address(id)}" target="_top">${esc(text)}</a>`
const product=s=>brands[s.product]+'　'+s.title
const open=(href,label)=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`
const implementation=s=>open('https://github.com/yamaguchiyoshito/vivia-'+s.product+'/blob/'+lock[s.product].revision+'/'+s.source,'検証版 '+lock[s.product].revision.slice(0,7))
const theme=()=>new URLSearchParams(location.search).get('tone') ?? sessionStorage.getItem('vivia-tone')
// A component tour focuses the existing control in its owning document.
// Never recreate the element, inject a stylesheet, or change product state.
const targets={
  excerpt:'.sheet:not([inert]) .quote',depth:'nav[aria-label="ピントを合わせる距離"] button',
  route:'.hits button',light:'#motion:not([hidden]), .hero:has(#motion[hidden]) .below',choice:'#reader a',
  time:'#dates button',figure:'figure button'
}
function locate(root,selector){
  const el=root?.querySelector(selector)
  if(el)return el
  for(const node of root?.querySelectorAll('*')??[]){
    if(node.shadowRoot){
      const match=locate(node.shadowRoot,selector)
      if(match)return match
    }
  }
}
async function focusInProduct(frame,id,button) {
  button.disabled=true
  try {
    for(let attempt=0;attempt<60 && frame.isConnected;attempt++){
      const el=locate(frame.contentDocument,targets[id])
      if(el && el.getClientRects().length){
        el.focus({preventScroll:true})
        el.scrollIntoView({block:'center',inline:'nearest'})
        button.dataset.located='true'
        return
      }
      await new Promise(done=>setTimeout(done,100))
    }
    button.textContent='読込後にもう一度試す'
  } finally {button.disabled=false}
}

class Atlas extends HTMLElement {
  connectedCallback() {
    this.className='atlas catalog'
    this.dataset.theme=theme()==='night'?'night':'day'
    const s=this.study
    this.step=0
    this.innerHTML=`<div class="shell">
      <header class="mast">
        <a href="${address('vivia--overview')}" target="_top"><span class="wordmark">vivia<span>.</span></span> <span>見本帳に戻る</span></a>
        <div class="switch" role="group" aria-label="見本帳の配色"><button type="button" data-mode="day">見本帳・昼</button><button type="button" data-mode="night">見本帳・夜</button></div>
      </header>
      <main><div class="at-lead"><span class="eyebrow">${levelName(s.level)}${s.level===6?'　/　'+brands[byId[s.id].product]:''}</span>
      <h1>${esc(s.title)}</h1><p>${esc(s.summary)}</p></div>
      <div class="at-content"></div></main>
      <footer><span>${jump('vivia--overview','←　見本帳')}</span><span data-next></span></footer></div>`
    for(const b of this.querySelectorAll('[data-mode]')) b.onclick=()=>{
      this.dataset.theme=b.dataset.mode
      sessionStorage.setItem('vivia-tone',b.dataset.mode)
      this.updateTheme()
    }
    const related=studies.filter(d=>d.level===s.level && (d.level!==6 || byId[d.id].product===byId[s.id].product))
    const next=related[(related.indexOf(s)+1)%related.length]
    this.querySelector('[data-next]').innerHTML=jump(storyId(next),next.title+'　→')
    this.updateTheme()
    environment.then(mode=>{
      if (!this.isConnected) return
      this.mode=mode
      this.show()
    })
  }

  updateTheme() {
    for(const b of this.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed',String(b.dataset.mode===this.dataset.theme))
  }
  show() {
    const s=this.study
    const area=this.querySelector('.at-content')
    const mount=(root,item)=>{
      const src=source(item,this.mode)
      if(!src){
        root.innerHTML='<div class="at-private"><b>ローカル版で開く</b><p>この画面は非公開製品の実装を使います。4製品版を起動し、同じ項目を選んでください。</p>'+open('https://github.com/yamaguchiyoshito/vivia-component-catalog/blob/main/docs/products.md#local','起動手順')+'</div>'
        return
      }
      const frame=document.createElement('iframe')
      frame.className='at-product'
      frame.dataset.screen=item.id
      frame.title=product(item)
      frame.referrerPolicy='no-referrer'
      frame.allowFullscreen=true
      frame.src=src
      root.replaceChildren(frame)
    }
    if(s.level===6||s.level===3) {
      const item=byId[s.items[0]], live=external(item)
      const available=source(item,this.mode)
      const related=studies.filter(d=>d.level!==6&&d.id!==s.id&&d.items.includes(item.id))
      const focus='./iframe.html?viewMode=story&id='+storyId(s)+'&canvas=full'
      const label=live?(this.mode.local?'製品ビルド · 検証版':'公開中の製品'):(available?'製品ビルド · 架空のデータ':'非公開製品')
      area.innerHTML=`<div class="at-tools">
        <span>${esc(product(item))}　/　${label}</span>
        ${available&&s.level===3?'<button class="at-target" type="button">部品に移動</button>':''}
        ${available?open(focus,'画面のみ'):''}
        ${live?open(live,'公開サイト'):''}
        ${available?'<button class="at-reset" type="button">再読み込み</button>':''}</div>
        <div class="at-demo"></div>
        <p class="at-how">${esc(item.action)}${item.product==='capture'?'　架空の下書きを使用しています。外部への転記・コピー・ダウンロードは無効です。':''}</p>
        <dl class="at-fields"><div><dt>構成部品</dt><dd>${esc(item.component)}</dd></div><div><dt>表現</dt><dd>${esc(item.expression)}</dd></div>
        <div><dt>参照先</dt><dd>${s.level===3?jump(screenId(item.id),'製品画面の詳細 →'):live?implementation(item):item.product==='capture'?'拡張機能の画面':'ローカル版'}</dd></div></dl>
        ${related.length?'<h2>関連する部品・表現・体験</h2><div class="at-related">'+related.map(d=>jump(storyId(d),levelName(d.level)+'　'+d.title)).join('')+'</div>':''}`
      if(available && new URLSearchParams(location.search).get('canvas')==='full') this.dataset.expanded='true'
      const demo=area.querySelector('.at-demo')
      mount(demo,item)
      const target=area.querySelector('.at-target')
      if(target)target.onclick=()=>focusInProduct(demo.querySelector('iframe'),s.id,target)
      area.querySelector('.at-reset')?.addEventListener('click',()=>mount(demo,item))
    } else if(s.level===7) {
      area.innerHTML=`<div class="at-path" role="group" aria-label="体験の手順">${s.items.map((id,i)=>
        `<button type="button" data-step="${i}" aria-pressed="${this.step===i}">${i+1}　${esc(byId[id].title)}</button>`).join('')}</div>
        <p class="at-note">各製品の画面を順に開きます。手順の切り替え時に入力内容を引き継ぎません。</p>
        <div class="at-demo"></div>
        <div class="at-progress"><button type="button" data-prev ${!this.step?'disabled':''}>← 戻る</button><span aria-live="polite">${this.step+1} / ${s.items.length}</span><button type="button" data-go>${this.step===s.items.length-1?'最初から':'次の場面へ →'}</button></div>`
      const current=byId[s.items[this.step]]
      mount(area.querySelector('.at-demo'),current)
      area.querySelector('.at-demo').insertAdjacentHTML('beforebegin',`<div class="at-how">${jump(screenId(current.id),product(current))}　${esc(current.action)}</div>`)
      const move=i=>{this.step=i;this.show();area.querySelector('[data-step="'+i+'"]').focus()}
      area.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>move(+b.dataset.step))
      area.querySelector('[data-go]').onclick=()=>move((this.step+1)%s.items.length)
      area.querySelector('[data-prev]').onclick=()=>move(this.step-1)
    } else {
      area.innerHTML='<div class="at-pair">'+s.items.map(id=>{
        const item=byId[id]
        return `<section><div class="at-pair-title">${jump(screenId(id),product(item)+' ↗')}<strong>${esc(s.level===5?item.expression:item.component)}</strong></div>
          <div class="at-demo"></div><p class="at-how">${esc(item.action)}${item.product==='capture'?'　架空の下書きを使用しています。外部への転記・コピー・ダウンロードは無効です。':''}</p></section>`
      }).join('')+'</div>'
      area.querySelectorAll('.at-demo').forEach((el,i)=>mount(el,byId[s.items[i]]))
    }
    this.dataset.ready='true'
  }
}
if(!customElements.get('vivia-atlas')) customElements.define('vivia-atlas',Atlas)
export function renderAtlas(id) {
  const root=document.createElement('vivia-atlas')
  root.study=studies.find(s=>s.id===id)
  return root
}
