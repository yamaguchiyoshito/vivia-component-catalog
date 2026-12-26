import './reader.css'
import reader from './data/reader.json' with {type:'json'}

// Public, self-contained studies. These authored fragments have no underlying accounts or articles.
const pages = [
  ['雨の余白', 'ひさしを出て三歩目で、雨の音が変わった。', '足もとの石と屋根の間に、もう一つの空間があった。'],
  ['水の地図', '水たまりにだけ、向かいの窓が残っている。', '低い場所から見る街には、見慣れない道がある。'],
  ['風を測る', '隣の帆がふくらんで、風の向きがわかった。', '測りたいものを、その隣から探してみる。'],
  ['窓辺の時刻', 'カーテンの影が、机の端をゆっくり越えた。', '同じ場所に何度も戻ると、時間に輪郭ができる。'],
  ['遠い灯り', '灯台が消える間に、対岸の家を数えた。', '強い光が去って、ようやく小さな光が見える。'],
  ['余韻の長さ', '風鈴が鳴りやんでから、庭の奥行きが戻った。', '耳が手放した音を、庭の石がしばらく預かっている。'],
  ['冬の渡し場', '舟を待つ人の足跡が、桟橋の先に集まる。', '次の一艘が来るまでの、水辺の小さな広場。'],
  ['名前のない丘', '帰る道を振り返ると、初めて丘の名が浮かんだ。', '登っているあいだは、自分のいる場所が見えなかった。']
]
const readerScreens = reader.screens

// Inputs to the markup builders are always local literals or indices.
const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('')
const page = i => pages[(i+pages.length)%pages.length]
const title = i => page(i)[0]
const line = i => page(i)[1]
const number = n => String(n).padStart(2,'0')
const noise = (i,k=1) => (Math.sin(i*11.717+k*38.19)*9423.08%1+1)%1
const svg = content => `<svg class="vr-art" viewBox="0 0 640 300" preserveAspectRatio="none" aria-hidden="true">${content}</svg>`
const place = (x,y) => `left:${x}%;top:${y}%`
const btn = (key,label,selected,css='',style='') => `<button type="button" data-vr-key="${key}" class="vr-btn ${css}" style="${style}"${selected===undefined?'':` aria-pressed="${selected}"`}>${label}</button>`
const row = (...items) => `<div class="vr-tools">${items.join('')}</div>`
const foot = text => `<div class="vr-caption">${text}</div>`
const field = (content,css='') => `<div class="vr-field ${css}">${content}</div>`
const marker = (i,x,y,label,selected,css) => btn(i,label,selected,'vr-spot '+css,place(x,y))

function paper(i,open) {
  return field(`<div class="vr-page">${open?`<h3>${title(i)}</h3>`:''}<p>${line(i)}${open?page(i)[2]:''}</p></div>`) +
    row(btn('prev','← 前へ'),btn('toggle',open?'一節に戻る':'本文を開く',open),btn('next','次へ →'))
}

const stations = [[12,67],[34,28],[44,67],[65,28],[86,67],[65,85]]
const tracks = [
  ['#cb705f','M0 201H217L334 84H640',[0,3]],
  ['#399581','M23 0V41L66 84H217L334 201H640',[1,4]],
  ['#8581bf','M281 0V201L335 255H520L550 225V0',[2,4,5]],
  ['#cb9642','M77 300V201L217 84H416V300',[0,1,3,5]]
]
function rail(i) {
  const lines = tracks.map(([color,d,ids])=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="4" opacity="${ids.includes(i)?1:.25}"/>`).join('')
  return field(svg(lines)+stations.map(([x,y],j)=>marker(j,x,y,title(j),j===i,'vr-station')).join(''),'vr-dots')+
    foot(`<b>${title(i)}駅</b>　${line(i)}`)
}

const topics = ['雨音','水辺','風景','時間']
const centers = [[21,31],[49,61],[78,31],[80,77]]
const inks = ['#80a990','#73a6b6','#d99578','#cfb06a']
function contour(x,y,i,z=1) {
  const shape='M-97 -9Q-94 -54 -42 -63T40 -64Q84 -62 97 -24T74 40Q64 73 22 64T-54 55Q-90 51 -97 -9Z'
  return `<g transform="translate(${x} ${y}) rotate(${i*34-13})">${repeat(5,j=>`<path d="${shape}" transform="scale(${z*(1-j*.13)})" fill="${inks[i]}" fill-opacity=".14" stroke="${inks[i]}" stroke-opacity=".74" stroke-width="1.6"/>`)}</g>`
}
function map(i,zoom,fragment) {
  if(zoom) return row(btn('toggle','← 全景へ'),`<b>${topics[i]}の島</b>`)+field(
    svg(contour(323,155,i,2.1))+repeat(2,j=>marker('open'+j,34+j*32,39+j*22,title(i+j*4),fragment===i+j*4,'vr-node')),'vr-dots')+foot(fragment<0?'記事を選んで一節を読む。':line(fragment))
  return field(svg(centers.map(([x,y],j)=>contour(x*6.4,y*3,j,j===i?1.16:.9)).join(''))+
    centers.map(([x,y],j)=>marker(j,x,y,topics[j],j===i,'vr-node')).join(''))+
    row(`<b>${topics[i]}</b>　2記事`,btn('toggle','島に近づく'))
}
function strata(i) {
  const bars=repeat(6,j=>btn(j,`<time>${number(8+j*2)}:${number(j*7)}</time><span>${title(j)}</span>`,j===i,'vr-band',`--shade:${12+Math.round(noise(j)*48)}%`))
  return field(`<div class="vr-section">${bars}</div>`) + foot(line(i))
}
function cards(i,dense,open) {
  return row('列数',btn('wide','2列',!dense),btn('dense','3列',dense))+
    (open?field(`<div class="vr-page"><h3>${title(i)}</h3><p>${line(i)}</p>${btn('toggle','一覧に戻る')}</div>`):
    `<div class="vr-grid" style="--cols:${dense?3:2}">${repeat(dense?6:4,j=>btn(j,`<strong>${title(j)}</strong><span>${line(j)}</span>`,undefined,'vr-card'))}</div>`)
}
function shelf(i) {
  const books=repeat(8,j=>btn(j,title(j),j===i,'vr-book',`--book:${['#365948','#536a57','#78674a','#485c68'][j%4]};height:${72+Math.floor(noise(j)*21)}%`))
  return field(`<div class="vr-books">${books}</div><section class="vr-slip"><b>${title(i)}</b><p>${line(i)}</p></section>`,'vr-shelf')
}
function trail(i) {
  return field(`<div class="vr-route">${repeat(3,j=>btn(j,`<small>${['出発','経由','到着'][j]}</small><i></i>${title(j)}`,i===j,'vr-hop'))}</div><p class="vr-quote">${line(i)}</p>`,'vr-dots')+
    row(btn('prev','← 戻る'),`${i+1} / 3`,btn('next','次へ →'))
}
function islands(i,linked) {
  return field(svg(contour(124,142,0,1.1)+`<path d="M124 142H490" stroke="currentColor" opacity=".65" stroke-width="2" stroke-dasharray="${linked?0:'6 6'}"/>`+contour(490,142,i+1,1.25))+
    `<span class="vr-spot vr-tile" style="${place(20,47)}">${title(0)}</span><span class="vr-spot vr-tile" style="${place(77,47)}">${title(i+2)}</span>`,'vr-dots')+
    foot(linked?'作例の中で接続しました。':line(i+2))+row(btn('next','別の候補'),btn('toggle',linked?'取り消す':'仮に結ぶ',linked))
}
// Authored pairs are repeatable in the catalog. Never read a real article or touch the clipboard.
function compare(i,duration) {
  const [a,b]=[[1,7],[6,3],[5,2]][i]
  const entry=n=>`<article><h3>${title(n)}</h3><p>${line(n)}</p></article>`
  return `<div class="vr-pair" style="--approach:${duration}ms">
    ${entry(a)}
    <button type="button" data-vr-key="collide" class="vr-gap" aria-expanded="false" aria-label="ぶつける。問いの見本を開く"><span>ぶつける</span></button>
    ${entry(b)}
  </div><div class="vr-question" hidden>
    「${title(a)}」から「${title(b)}」を、その逆からも読んでください。かみ合わない点を一つ残し、片方だけでは生まれない問いを一つ挙げてください。
  </div>`+row('<button type="button" class="vr-btn" data-vr-key="prev" aria-label="前の組" '+(i===0?'disabled':'')+'>←</button>',
    '<button type="button" class="vr-btn" data-vr-key="next" aria-label="次の組" '+(i===2?'disabled':'')+'>→</button>')
}
function observe(i) {
  const counts=[5,17,11,24,32,9,16].slice(i===0?-3:0)
  return row(btn('short','3日間',i===0),btn('long','7日間',i===1))+
    `<div class="vr-chart"><b>日別閲覧増分　+${counts.reduce((a,b)=>a+b,0)}</b>${counts.map((n,j)=>`<div><time>04/${number(8-counts.length+j)}</time><i style="width:${n*3}%"></i><span>${n}</span></div>`).join('')}</div>`
}
function rain(i) {
  const hills = repeat(4,j=>`<path d="M0 240 ${repeat(85,n=>`L${n*8} ${160+j*18+Math.round(Math.cos(n*.12+j*4)*18+noise(n,j)*9)} `)}V300H0Z" fill="currentColor" opacity="${.05+j*.024}"/>`)
  const rain = repeat(52,j=>{
    const x=~~(noise(j,3)*640),y=~~(noise(j,2)*230)
    return `<path d="M${x} ${y}v${15+~~(noise(j)*24)}" stroke="currentColor" stroke-opacity=".18"/>`
  })
  const rings=repeat(12,j=>`<ellipse cx="${~~(noise(j,7)*640)}" cy="${241+~~(noise(j,8)*58)}" rx="${9+~~(noise(j)*45)}" ry="4.2" fill="none" stroke="currentColor" opacity=".19"/>`)
  const words=repeat(8,j=>{
    const depth=(j+1)%3
    return `<span class="vr-rain-title" style="${place(6+j*12,5+(j*23)%39)};font-size:${[19,15,12][depth]}px;opacity:${!i||i===depth+1?1:.2};animation-delay:${j*90}ms">${title(j)}</span>`
  })
  return row(...['全景','前景','中景','背景'].map((label,j)=>btn(j,label,i===j)))+field(svg(hills+rain+rings)+words,'vr-rain')
}
function walk(i) {
  const trees=repeat(28,j=>{
    const scale=.18+(j%14)**2/150
    const sign=j<14?-1:1
    const x=320+sign*(30+scale*(140+noise(j,i+1)*142))
    const y=137+scale*100
    return `<g fill="#152f27" opacity="${Math.min(.94,.3+scale*.5)}" transform="translate(${~~x} ${~~y}) scale(${scale.toFixed(2)})"><path d="M-5 0L-2 -74H2L5 0Z"/><ellipse cx="-5" cy="-95" rx="26" ry="47"/><ellipse cx="10" cy="-80" rx="24" ry="35"/></g>`
  })
  const road=`<path d="M0 157Q130 125 315 146Q480 115 640 141V300H0Z" fill="#526958"/><path d="M316 145Q365 175 189 300H474Q302 178 325 145Z" fill="#afa78b" opacity=".8"/>`
  return field(svg(road+trees)+`<p class="vr-float" style="top:${22+i*7}%">${title(i)}</p>`,'vr-walk')+
    row(btn('prev','↓ 後退'),`小径　${i+1} / 5`,btn('next','↑ 前進'))
}
function pond(i) {
  const x=135+((i+1)*181)%370,y=169+Math.round(49*Math.sin(i))
  const rings=repeat(9,j=>`<ellipse class="vr-wave" cx="${x}" cy="${y}" rx="${18+j*33}" ry="${7+j*12}" stroke="#e8f2db" stroke-width="1.4" fill="none" opacity="${(.74-j*.065).toFixed(2)}"/>`)
  const reeds=repeat(9,j=>`<path d="M12 300Q${19+j*6} ${232-j*5} ${24+j*13} ${205+~~(noise(j)*76)}" fill="none" stroke="#9da68b" opacity=".7" stroke-width="1.8"/>`)
  return field(svg(rings+reeds)+btn('next',`<span>${line(i)}</span><span>${line(i+3)}</span><small>水面に触れる</small>`,undefined,'vr-impact'),'vr-pond')
}
function beach(i,step) {
  const waves=repeat(6,j=>`<path d="M-10 ${201-j*23}Q172 ${165-j*23} 271 ${159-j*23}T650 ${67-j*21}" stroke="#eff2d7" fill="none" opacity="${.52-j*.08}" stroke-width="${j?1:3}"/>`)
  const shore=`<path d="M-10 211Q172 175 271 169T650 77V300H-10Z" fill="#a99e80"/><path d="M-10 211Q172 175 271 169T650 77V107Q308 189 227 190T-10 233Z" fill="#796e59" opacity=".55"/>`
  const bottle=`<g transform="translate(468 186) rotate(22)"><path d="M-13 -7H16Q21 -7 23 -4H34V4H23Q21 7 16 7H-13Z" fill="#4a7662" stroke="#f6fff2"/><path d="M-10 -4H16" stroke="#deece0" stroke-width="2"/><path d="M34 -5H39V5H34Z" fill="#a57446"/></g>`
  return field(svg(shore+waves+(step?'':bottle))+`<p class="vr-float">${[title(i),'小さな瓶に、紙片が一枚。',line(i)][step]}</p>`,'vr-sea')+
    row(btn('next',['瓶を受け取る','瓶を開封する','海へ戻す'][step]))
}
const points = [[14,63],[36,27],[59,57],[81,31],[84,76]]
function stars(count) {
  return repeat(count,j=>`<circle cx="${~~(noise(j)*640)}" cy="${~~(noise(j,8)*300)}" r="${j%9===0?1.5:.9}" fill="#fff9da" opacity="${(.2+noise(j,4)*.68).toFixed(2)}"/>`)
}
function sky(picks) {
  const pair = picks.map(j=>points[j].map((n,k)=>n*(k?3:6.4)).join(',')).join(' ')
  const dots = points.map(([x,y],j)=>marker(j,x,y,title(j),picks.includes(j),'vr-star')).join('')
  return field(svg(stars(98)+`<polyline fill="none" stroke="#ffe69d" stroke-width="2" points="${pair}"/>`)+dots,'vr-sky')+
    (picks.length===2?row(`${title(picks[0])} × ${title(picks[1])}`,btn('clear','線をほどく')):foot(picks.length?line(picks[0]):'二つの星を選んで、線を結ぶ。'))
}
function galaxy(i) {
  const dotCount=[41,105,212][i]
  const spiral = repeat(dotCount,j=>{
    const r=~~(Math.sqrt(noise(j,4))*(112+i*41)), a=j%3*2.094+r*.014+noise(j,6)*1.1
    const x=~~(r*Math.cos(a)),y=~~(r*Math.sin(a)*.55)
    const glow=j%13===0
    return `${glow?`<path d="M0 0L${x} ${y}" stroke="#cce0df" opacity=".23"/><circle cx="${x}" cy="${y}" r="6" fill="#fff" opacity=".15"/>`:''}<circle cx="${x}" cy="${y}" r="${glow?2.9:1.6}" fill="${j%3===0?'#fbedbb':'#e0f9f4'}" opacity="${glow?1:.72}"/>`
  })
  return field(svg(`<g transform="translate(320 150) rotate(-15)">${spiral}</g>`)+
    `<span class="vr-count">${dotCount} 記事</span>`,'vr-galaxy')+row(...['04/01','04/02','04/03'].map((date,j)=>btn(j,date,i===j)))
}
function mist(i,held) {
  return field(btn('toggle',`<span>${line(i)}</span><small>${held?'手を離す':'一節を留める'}</small>`,held,'vr-mist-trigger'),'vr-mist'+(held?' vr-clear':''))
}
function garden(i) {
  const levels = [[20,63,1.2],[45,38,.8],[69,70,1.4],[82,29,.6]]
  const days = [1,4,32,68], counts=[12,8,14,6]
  const stones = levels.map(([x,y,s],j)=>`<g transform="translate(${x*6.4} ${y*3}) scale(${s})">
    ${repeat(6-j,jj=>`<ellipse cx="0" cy="0" rx="${40+jj*9}" ry="${14+jj*4}" fill="none" opacity="${.65-.08*jj}" stroke="#eee9d6" stroke-width="2"/>`)}
    <ellipse rx="${29+j*6}" ry="12" fill="#51613f" opacity=".85"/><path d="M-25 0L-13 -39L2 -50L18 -40L26 1Q0 10 -25 0" fill="#424a45"/>
    <path d="M-25 0L-13 -39L2 -50L-2 -24L-12 0Z" fill="#89908a"/>
    <path d="M-2 -24L2 -50L18 -40L22 -21Z" fill="#697069"/></g>`).join('')
  return field(svg(stones)+levels.map(([x,y],j)=>marker(j,x,y+6,topics[j],i===j,'vr-node')).join(''),'vr-garden')+
    foot(`<b>${topics[i]}</b>　${counts[i]}記事　手入れは${days[i]}日前`)
}
export function renderReader(root,id,signal) {
  const study = readerScreens.find(item=>item.id===id)
  if(!study) throw new Error('Unknown Reader study')
  if(signal?.aborted) return
  let i=id==='galaxy'?2:0
  let open=false, dense=false, seen=0, duration=2400, step=0, picks=[], fragment=-1
  const renderers = {
    shidoku:()=>paper(i,open), rail:()=>rail(i), map:()=>map(i,open,fragment),
    strata:()=>strata(i), zukan:()=>cards(i,dense,open), wandering:()=>walk(i),
    rain:()=>rain(i), ripple:()=>pond(i), shoreline:()=>beach(i,step), sky:()=>sky(picks),
    galaxy:()=>galaxy(i), fog:()=>mist(i,open), garden:()=>garden(i),
    shoka:()=>shelf(i), trail:()=>trail(i), islands:()=>islands(i,open),
    discovery:()=>compare(i,duration), observe:()=>observe(i)
  }
  const panel = document.createElement('section')
  panel.className='vr-pane'
  panel.setAttribute('aria-label',study.title+'の作例')
  function draw() {
    panel.innerHTML=`<div class="vr-top"><b>${study.title}</b><span>合成データ</span></div><div class="vr-body" aria-live="polite" aria-atomic="true">${renderers[id]()}</div>`
  }
  draw()
  root.replaceChildren(panel)
  panel.addEventListener('click',event=>{
    const button=event.target.closest('[data-vr-key]')
    if(!button) return
    const key=button.dataset.vrKey
    if(key==='collide') {
      const example=panel.querySelector('.vr-question')
      const expanded=example.hidden
      example.hidden=!expanded
      button.setAttribute('aria-expanded',String(expanded))
      button.setAttribute('aria-label',expanded?'問いを閉じる':'ぶつける。問いの見本を開く')
      button.querySelector('span').textContent=expanded?'問いを閉じる':'ぶつける'
      return
    }
    if(key==='toggle') {
      if(id==='fog' && open) i=(i+1)%pages.length
      open=!open
      fragment=-1
    } else if(key==='prev'||key==='next') {
      if(id==='shoreline') {
        step=(step+1)%3
        if(!step) i=(i+1)%pages.length
      } else {
        const count=({discovery:3,trail:3,wandering:5,islands:3})[id]??pages.length
        i=(i+(key==='prev'?-1:1)+count)%count
        if(id==='discovery') { duration=i>seen?900:0; seen=Math.max(seen,i) }
        open=false
      }
    } else if(key==='wide'||key==='dense') dense=key==='dense'
    else if(key==='long'||key==='short') i=Number(key==='long')
    else if(key==='clear') picks=[]
    else if(key.startsWith('open')) fragment=i+Number(key.at(-1))*4
    else if(id==='sky') {
      const n=Number(key)
      picks=picks.includes(n)?picks.filter(j=>j!==n):picks.length===2?[n]:[...picks,n]
    } else {
      i=Number(key)
      if(id==='zukan') open=true
    }
    draw()
    if(!event.detail) {
      const buttons=Array.from(panel.querySelectorAll('button'))
      const focus=buttons.find(b=>!b.disabled && b.dataset.vrKey===key)??buttons.find(b=>b.dataset.vrKey==='toggle')??buttons.find(b=>!b.disabled && b.getClientRects().length && getComputedStyle(b).visibility==='visible')
      focus?.focus({preventScroll:true})
    }
  },{signal})
}
