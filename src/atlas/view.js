import {renderLP} from './lp.js'
import {renderReader} from './reader.js'
import {renderSynthetic} from './private-samples.js'
import {part} from './parts.js'
import {studies,byId,brands,screenId,levelName,external,address,storyId} from './model.js'
import {esc} from './home.js'
import lock from '../../products.lock.json'
import '../catalog.css'
import './atlas.css'

const render={lp:renderLP,reader:renderReader,app:renderSynthetic,capture:renderSynthetic}
const jump=(id,text)=>`<a href="${address(id)}" target="_top">${esc(text)}</a>`
const product=s=>brands[s.product]+'　'+s.title
const open=(href,label)=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`
const implementation=s=>open('https://github.com/yamaguchiyoshito/vivia-'+s.product+'/blob/'+lock[s.product].revision+'/'+s.source,'実装 '+lock[s.product].revision.slice(0,7))
const theme=()=>new URLSearchParams(location.search).get('tone') ?? sessionStorage.getItem('vivia-tone')
class Atlas extends HTMLElement {
  connectedCallback() {
    this.className='atlas catalog'
    this.dataset.theme=theme()==='night'?'night':'day'
    const s=this.study
    this.step=0
    this.innerHTML=`<div class="shell">
      <header class="mast">
        <a href="${address('vivia--overview')}" target="_top"><span class="wordmark">vivia<span>.</span></span> <span>見本帳に戻る</span></a>
        <div class="switch" role="group" aria-label="作例の配色"><button type="button" data-mode="day">昼</button><button type="button" data-mode="night">夜</button></div>
      </header>
      <main><div class="at-lead"><span class="eyebrow">${levelName(s.level)}${s.level===6?'　/　'+brands[byId[s.id].product]:''}</span>
      <h1>${esc(s.title)}</h1><p>${esc(s.summary)}</p></div>
      <div class="at-content"></div></main>
      <footer><span>${jump('vivia--overview','←　見本帳')}</span><span data-next></span></footer></div>`
    for(const b of this.querySelectorAll('[data-mode]')) b.onclick=()=>{
      this.dataset.theme=b.dataset.mode
      sessionStorage.setItem('vivia-tone',b.dataset.mode)
      this.show()
    }
    const related=studies.filter(d=>d.level===s.level && (d.level!==6 || byId[d.id].product===byId[s.id].product))
    const next=related[(related.indexOf(s)+1)%related.length]
    this.querySelector('[data-next]').innerHTML=jump(storyId(next),next.title+'　→')
    this.show()
  }
  disconnectedCallback(){this.life?.abort()}
  show() {
    this.life?.abort()
    this.life=new AbortController()
    const signal=this.life.signal
    const s=this.study
    const area=this.querySelector('.at-content')
    const tone=this.dataset.theme
    for(const b of this.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed',String(b.dataset.mode===tone))
    const mount=(root,item)=>{
      root.dataset.tone=tone
      render[item.product](root,item.id,signal)
    }
    if(s.level===6) {
      const item=byId[s.id], live=external(item)
      const related=studies.filter(d=>d.level!==6&&d.items.includes(item.id))
      area.innerHTML=`<div class="at-tools">
        <span>${live?'操作例 · 見本用データ':'合成例 · 通信・保存なし'}</span>
        ${live?`<button type="button" class="at-live" aria-expanded="false">公開画面を見る</button>${open(live,'別タブで開く')}`:''}
        <button class="at-reset" type="button">初期状態に戻す</button></div>
        <div class="at-demo"></div>${live?'<div class="at-frame" hidden></div>':''}
        <p class="at-how">${esc(item.action)}</p>
        <dl class="at-fields"><div><dt>構成部品</dt><dd>${esc(item.component)}</dd></div><div><dt>表現</dt><dd>${esc(item.expression)}</dd></div>
        <div><dt>参照先</dt><dd>${live?implementation(item):'合成データのみ'}</dd></div></dl>
        ${related.length?'<h2>この画面を使った作例</h2><div class="at-related">'+related.map(d=>jump(storyId(d),levelName(d.level)+'　'+d.title)).join('')+'</div>':''}
        ${item.product==='lp'?'<p class="at-note">'+open('./lp/NOTICE.txt','図版のライセンス')+'</p>':''}`
      const demo=area.querySelector('.at-demo')
      mount(demo,item)
      area.querySelector('.at-reset').onclick=()=>{this.show();area.querySelector('.at-reset').focus()}
      if(live) {
        const toggle=area.querySelector('.at-live')
        const box=area.querySelector('.at-frame')
        toggle.onclick=()=>{
          const active=box.hidden
          toggle.setAttribute('aria-expanded',String(active))
          toggle.textContent=active?'操作例に戻る':'公開画面を見る'
          box.hidden=!active
          demo.hidden=active
          area.querySelector('.at-tools span').textContent=active?'公開中の実画面':'操作例 · 見本用データ'
          area.querySelector('.at-how').textContent=active?'公開サイトの現行版を表示しています。操作例と内容や配色が異なる場合があります。表示できない場合は別タブで開いてください。':item.action
          box.replaceChildren()
          if(active) {
            const frame=document.createElement('iframe')
            frame.title=product(item)+' の公開画面'
            frame.setAttribute('sandbox','allow-scripts')
            frame.referrerPolicy='no-referrer'
            frame.src=live
            box.append(frame)
          }
        }
      }
    } else if(s.level===3) {
      const item=byId[s.items[0]]
      area.innerHTML=`<div class="at-isolated"></div><p class="at-how">部品の操作例　／　${jump(screenId(item.id),product(item)+' での使い方 →')}</p>`
      part(area.querySelector('.at-isolated'),s.id,signal)
    } else if(s.level===7) {
      area.innerHTML=`<div class="at-path" role="group" aria-label="体験の手順">${s.items.map((id,i)=>
        `<button type="button" data-step="${i}" aria-pressed="${this.step===i}">${i+1}　${esc(byId[id].title)}</button>`).join('')}</div>
        <p class="at-note">複数の作例を順にたどる体験です。画面間で記事や入力内容の受け渡しはありません。</p>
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
          <div class="at-demo"></div><p class="at-how">${esc(item.action)}</p></section>`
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
