import './motion.css'

let nextScene = 0

// All shapes and timings belong to this fixture. Only the clock, frame queue and
// fullscreen behavior come from the release under test.
function landscape() {
  const id = 'shore-' + (++nextScene)
  const repeat = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join('')
  const trees = (x, y, n, interval) => repeat(n, i => {
    const h = 18 + (i * 79 % 49)
    return `<use href="#${id}-pine" transform="translate(${x + i*interval} ${y + 7*Math.sin(i)}) scale(${h / 60})"/>`
  })
  const houses = repeat(24, i => {
    const h = 9 + (i * 43 % 37)
    return `<g transform="translate(${290 + 16*i} ${283-h})">
      <rect width="14" height="${h}"/>
      <path class="mv-light" d="M3 4h3v2H3z M8 4h3v2H8z ${h>18 ? 'M3 11h3v2H3z' : ''}"/>
    </g>`
  })
  const beams = repeat(24, i => {
    const length = 7 + i*23%49
    const x = 700 - length/2 + i*71%29 - 14
    return `<path d="M${x} ${314+i*6}h${length}"/>`
  })

  return `<svg class="mv-art" viewBox="0 0 1200 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="川に架かる橋と、丘のふもとの小さな街">
    <defs>
      <linearGradient id="${id}-sky" x2="0" y2="1">
        <stop stop-color="var(--sky)"/><stop offset="1" stop-color="var(--glow)"/>
      </linearGradient>
      <linearGradient id="${id}-water" x2="0" y2="1">
        <stop stop-color="var(--haze)"/><stop offset="1" stop-color="var(--water)"/>
      </linearGradient>
      <path id="${id}-pine" d="M-2 0v-10h-13l9-14h-5l7-14h-4L0-60 8-38H4l7 14H6l9 14H2V0Z"/>
    </defs>
    <path fill="url(#${id}-sky)" d="M0 0h1200v310H0z"/>
    <g class="mv-stars" fill="#fffad3">
      ${repeat(66, i => `<circle cx="${(37*i*i+21*i)%1200}" cy="${(i*53)%153}" r="${0.5+i%4*.27}"/>`)}
    </g>
    <g fill="var(--sun)">
      <circle cx="700" cy="118" r="76" opacity=".08"/>
      <circle cx="700" cy="118" r="57" opacity=".14"/>
      <circle cx="700" cy="118" r="40"/>
    </g>
    <g class="mv-cloud" fill="var(--mist)" opacity=".6">
      <path d="M-100 92Q44 86 96 76T310 80L489 92Z M484 149Q610 144 646 134T785 133L922 149Z"/>
      <path d="M792 72Q895 70 992 46T1230 44L1300 72Z" opacity=".45"/>
    </g>
    <path fill="var(--distant)" d="M0 191L159 129 223 142 277 119 353 171 430 157 495 193 604 166 698 200 816 157 865 164 959 110 1017 128 1091 102 1200 142V332H0Z"/>
    <path fill="var(--ridge)" d="M0 163Q106 119 263 179T498 207Q533 195 642 232T836 197Q924 167 1024 194L1200 120V324H0Z"/>
    <path fill="var(--mist)" opacity=".55" d="M0 225Q260 205 442 223T765 234L1200 196V304H0Z"/>
    <path fill="var(--slope)" d="M0 181Q216 145 399 232T680 261Q763 218 838 232T1096 177L1200 184V314H0Z"/>
    <g fill="var(--city)">
      ${houses}
      <path d="M507 283v-67h8v-8h13v8h8v67zM547 283v-53h18v53zM585 283v-38h12v-29h8v29h10v38z"/>
      <path d="M521 210v-28m-9 42h19m-19 7h19m-19 7h19m-19 7h19" stroke="var(--city)" stroke-width="2"/>
      <path class="mv-light" d="M512 221h19v2h-19z M512 228h19v2h-19z M512 242h19v2h-19z M551 234h3v9h-3z M558 234h3v9h-3z M599 223h4v10h-4z"/>
    </g>
    <path fill="url(#${id}-water)" d="M0 282h1200v218H0z"/>
    <path fill="var(--city)" d="M0 266Q212 268 348 275T636 279L700 284 0 294Z M1200 231Q952 242 884 268L733 285 1200 298Z"/>
    <g stroke="var(--mist)" fill="none" stroke-width="1.3" opacity=".58" stroke-linecap="round">
      ${repeat(86,i=>`<path d="M${(i*241)%1173} ${296+i*41%197}h${9+i*47%98}"/>`)}
    </g>
    <g class="mv-glints" stroke="var(--sun)" opacity=".65" stroke-width="2" stroke-linecap="round">${beams}</g>
    <g fill="var(--bank)">
      <path d="M0 220Q151 240 246 281L358 289 381 298 463 331 0 367Z M1200 162Q1076 209 986 276L857 289 797 319 1200 364Z"/>
      ${trees(113,283,13,10)}${trees(973,285,17,11)}
      <path d="M350 293h523v5H350z M453 298h7v29h-7z M578 298h7v34h-7z M706 298h7v29h-7z M831 298h7v26h-7z"/>
      <g stroke="var(--bank)" fill="none" stroke-width="1.8">
        <path d="M350 289h523 M450 295v-27h13m243 27v-27h13M457 293v-16M581 293v-16M710 293v-16M835 293v-16"/>
        <path d="M367 294Q437 294 457 279Q518 307 581 279Q642 307 710 279Q761 304 835 279" opacity=".8"/>
      </g>
      <path class="mv-light" d="M456 269h7v4h-7z M712 269h7v4h-7z"/>
    </g>
    <g class="mv-boat" fill="var(--near)">
      <path d="M557 382h58l-7 7h-43z M581 382v-38h1v38z"/>
      <path fill="var(--sail)" d="M584 345v34h23Q591 366 584 345Z M579 356v23h-14Z"/>
      <path d="M533 389h30m-6 4h46m-32 4h19" stroke="var(--near)" opacity=".55" fill="none"/>
    </g>
    <g fill="var(--bank)">
      <path d="M0 328Q136 311 292 371T585 446L0 484Z M1200 316Q1124 307 981 375L810 422 1200 472Z"/>
      ${trees(231,382,9,10)}${trees(876,419,13,11)}
    </g>
    <g fill="var(--near)">
      <path d="M0 315Q140 337 261 418Q406 419 495 462L627 500H0Z M1200 309Q1039 402 962 416T707 500H1200Z"/>
      ${trees(6,363,16,10)}${trees(149,418,12,11)}${trees(306,449,9,12)}${trees(985,418,17,13)}
      <use href="#${id}-pine" transform="translate(116 378) scale(2.45)"/>
      <use href="#${id}-pine" transform="translate(1098 394) scale(2.1)"/>
    </g>
  </svg>`
}

const glyph = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`

export function renderMotion(root, ui, signal, kind, frozen) {
  const fullscreen = kind === 'fullscreen'
  root.innerHTML = `<div class="mv-home">
    <section class="mv-player" data-testid="scene" aria-label="川辺の風景">
      <div class="mv-picture">
        ${landscape()}
        ${fullscreen ? '<button class="mv-expand" type="button" data-testid="fullscreen"></button>' : ''}
      </div>
      <div class="mv-toolbar">
        <time role="timer" aria-label="経過時間" data-testid="clock"></time>
        <button type="button" data-testid="play-toggle"></button>
        <button type="button" data-testid="reset" aria-label="リセット" title="リセット">
          ${glyph('M4 4v6h6M4 10a8.5 8.5 0 1 1 .7 6')}
        </button>
      </div>
      <p class="mv-message" role="status" hidden></p>
    </section>
  </div>${fullscreen ? '<dialog class="mv-expanded" aria-label="川辺の風景を全画面表示"></dialog>' : ''}`

  const scene = root.querySelector('.mv-player')
  const timer = scene.querySelector('time')
  const toggle = scene.querySelector('[data-testid="play-toggle"]')
  const message = scene.querySelector('.mv-message')
  const boat = scene.querySelector('.mv-boat')
  const glints = scene.querySelector('.mv-glints')
  const clouds = scene.querySelector('.mv-cloud')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const frames = ui.frameScheduler.client('catalog-' + kind, signal)
  let clock = ui.createAmbientClock(frozen ? 12.5 : 0)
  let playing = !frozen && !motion.matches

  function draw() {
    const t = clock.seconds
    const tenths = Math.floor(t * 10)
    const pad = n => String(n).padStart(2, '0')
    const label = pad(Math.floor(tenths / 600)) + ':' + pad(Math.floor(tenths / 10) % 60) + '.' + (tenths % 10)
    if (timer.textContent !== label) {
      timer.textContent = label
      timer.dateTime = 'PT' + tenths / 10 + 'S'
    }
    if (motion.matches) return
    boat.setAttribute('transform', `translate(${85*Math.sin(t/17)} ${1.7*Math.sin(t*1.8)})`)
    glints.setAttribute('transform', `translate(${5*Math.sin(t)} 0)`)
    clouds.setAttribute('transform', `translate(${40*Math.sin(t/23)} 0)`)
  }

  function frame(timestamp) {
    if (document.hidden || !playing) return
    clock.tick(timestamp)
    draw()
    frames.request(frame)
  }

  function sync() {
    frames.cancelAll()
    clock.pause()
    const active = playing && !document.hidden
    timer.dataset.playing = String(active)
    toggle.innerHTML = playing ? glyph('M9 5v14M15 5v14') + '一時停止' : glyph('M7 5l11 7-11 7z') + '再生'
    message.hidden = !motion.matches
    message.textContent = motion.matches ? '動きの抑制が有効です。再生すると時計だけが進みます。' : ''
    draw()
    if (active) frames.request(frame)
  }

  toggle.addEventListener('click', () => { playing = !playing; sync() }, {signal})
  scene.querySelector('[data-testid="reset"]').addEventListener('click', () => {
    playing = false
    clock = ui.createAmbientClock(0)
    sync()
  }, {signal})
  motion.addEventListener('change', () => {
    if (motion.matches) playing = false
    sync()
  }, {signal})
  document.addEventListener('visibilitychange', sync, {signal})
  if (fullscreen) {
    ui.bindFullscreen({
      scene, root, expanded:root.querySelector('dialog'), button:scene.querySelector('.mv-expand'), signal,
      onError() {
        message.hidden = false
        message.textContent = '全画面に切り替えられませんでした。'
      }
    })
  }
  sync()
}
