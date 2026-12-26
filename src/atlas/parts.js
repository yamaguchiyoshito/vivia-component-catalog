// Small, isolated studies. No navigation, product data, or recording.
export function part(root,id,signal) {
  const parts = {
    excerpt:['雨の余白','ひさしを出て三歩目で、雨の音が変わった。<p hidden>足もとの石と屋根の間に、もう一つの空間があった。</p>',['続きを読む','閉じる']],
    depth:['焦点の距離','<div class="at-depth">'+['遠い灯り','水の地図','雨の余白','渡し場','名前のない丘','余韻','窓辺の時刻','風を測る'].map((t,i)=>'<span data-plane="'+i%3+'">'+t+'</span>').join('')+'</div>',['前景','中景','背景']],
    route:['通り過ぎる駅','<div class="at-line"></div>',['朝の光','庭の影','木漏れ日','水の輪']],
    light:['水面の光','<div class="at-light"></div>',['光を止める','再開する']],
    choice:['読み始める場所','<output></output>',['一節を試しに読む','雨景を開く']],
    time:['五月の観察','<output></output>',['6日','13日','27日']],
    figure:['転記前の確認','光と影の境目で、鳥の声が変わった。<figure><svg viewBox="0 0 240 58" width="210" role="img" aria-label="光と影の重なり"><circle cx="103" cy="29" r="28" fill="#e2ae68"/><circle cx="137" cy="29" r="28" fill="#537f73" opacity=".82"/></svg><figcaption>図 1　光と影</figcaption></figure><output></output>',['図を除外','図を戻す']]
  }
  const [title,body,actions]=parts[id]
  const toggle=['light','excerpt','figure'].includes(id)
  root.innerHTML=`<section class="at-part" data-study="${id}"><h3>${title}</h3><div>${body}</div>
    <div class="at-buttons">${actions.slice(0,toggle?1:undefined).map(t=>'<button type="button">'+t+'</button>').join('')}</div></section>`
  if(id==='light') root.style.setProperty('--photo', "url('"+new URL('./lp/pond.webp',document.baseURI).href+"')")
  const buttons=[...root.querySelectorAll('button')]
  const one=s=>root.querySelector(s)
  let current=0
  function set(i) {
    current=i
    if(toggle) buttons[0].textContent=actions[i]
    else buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    if(id==='depth') root.querySelectorAll('[data-plane]').forEach(el=>el.classList.toggle('clear',+el.dataset.plane===i))
    if(id==='excerpt') {one('p').hidden=!i;buttons[0].setAttribute('aria-expanded',!!i)}
    if(id==='route') one('.at-line').textContent=actions.slice(Math.max(i-1,0),i+2).map(a=>a===actions[i]?'● '+a:'○ '+a).join(' ── ')
    if(id==='time') one('output').textContent=['静かな場所を探す。','音の差で歩幅が変わる。','音の境目で景色を見直す。'][i]
    if(id==='choice') one('output').textContent=['一節を選び、前後の文章を開く。','降ってくる題名に目を留める。'][i]
    if(id==='figure'){one('figure').hidden=!!i;one('output').textContent=i?'本文のみ':'本文と図1枚'}
    if(id==='light') one('.at-light').classList.toggle('paused',!!i)
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>set(toggle?1-current:i),{signal}))
  set(0)
}
