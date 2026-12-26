import lp from './data/lp.json' with {type:'json'}
import reader from './data/reader.json' with {type:'json'}
import capture from './data/capture.json' with {type:'json'}
import app from './data/app.json' with {type:'json'}

export const brands = {lp:'LP',reader:'Reader',app:'App',capture:'Capture'}
export const screens = [lp,reader,app,capture].flatMap(({product,screens}) =>
  screens.map(s => ({...s,product})))
export const byId = Object.fromEntries(screens.map(s=>[s.id,s]))
export const levels = ['基礎','操作部品','構成部品','操作パターン','表現','画面','体験の流れ']
export const levelName = n => '0'+n+'　'+levels[n-1]
export const legacy = [
  ['tokens','余白と形',1],['reading','文字と長文',1],['motion','時計と動き',1],
  ['controls','ボタンとアイコン',2],['forms','入力と選択',2],['fullscreen','全画面表示',2]
]
const parts = [
  ['excerpt','試読の一節','shidoku','本文を開く前に、一節だけで読むかどうかを決められる。'],
  ['depth','雨景の焦点','rain','距離を選ぶと、三層のうち一つだけが鮮明になる。'],
  ['route','駅と隣接する駅','rail','記事を一つ選び、路線の中でつながる駅をたどる。'],
  ['light','光の停止と再開','cover','写真を固定し、光量だけを変える。動きを減らす設定のときは停止ボタンを表示しない。'],
  ['choice','読み方の選択','routes','二つの入口で、次にできることを先に見せる。'],
  ['time','時点切り替え','app-timeline','同じ問いに対する見方を、日付ごとに切り替える。'],
  ['figure','図の除外と復元','capture-preview','文章を残したまま、図を転記候補から外し、必要なら元に戻す。']
]
const comparisons = [
  ['entry','入口を選ぶ','routes','zukan','二択と一覧。どちらも、開く前に内容を短く見せる。'],
  ['focus','一つに絞る','rail','map','つながりを駅でたどる方法と、島から話題を選ぶ方法を比べる。'],
  ['progress','必要なときに開く','install','shidoku','最初に何を示し、何を開く操作の後に残すか。'],
  ['review','決める前に取り消す','app-review','capture-preview','判断を保留する操作と、対象から図を外す操作。どちらも元の状態に戻せる。']
]
const expressions = [
  ['weather','光と雨','cover','rain','動く光で写真に時間を与える。文字を降らせると、動きそのものが読む対象になる。'],
  ['water','波紋と引き波','ripple','shoreline','一度触れると広がる波と、待っている間に何かを運んでくる波。'],
  ['density','霧と遠近','fog','wandering','見通せない距離を、文字の濃さと道の奥行きで描き分ける。'],
  ['stars','星と星群','sky','galaxy','二つの星を自分で結ぶ表現と、すでにある関係を見渡す表現。'],
  ['layers','時間の断面','strata','app-timeline','積み重なった記録を、地層と稜線という二つの断面から見る。'],
  ['land','島と庭','islands','garden','知識のまとまりを海に浮かぶ島と、庭に据えた石で表す。'],
  ['order','選ぶ棚と偶然の組','shoka','discovery','棚から一冊を選ぶ場合と、偶然の二つに出会う場合で、読む人の最初の行動が変わる。']
]
const paths = [
  ['read','表紙から一節へ',['cover','routes','shidoku'],'表紙から「読む」を選び、試読で一節を開く。'],
  ['encounter','雨景から再発見へ',['routes','rain','shidoku','discovery'],'雨に混じる題名を見つけ、一節を読む。発見では、直前の記事を起点にせず、偶然の組に出会う。'],
  ['wander','話題をたどる',['map','rail','trail','shoka'],'話題のまとまりを選び、記事同士の関係をたどり、一冊を読み返す。'],
  ['resume','判断を保留して再開する',['app-timeline','app-review'],'手がかりの変化を読み、判断をいったん保留してから再開する。'],
  ['keep','転記の前に確かめる',['install','capture-preview'],'導入手順から、会話と図の転記範囲の確認まで。実際の送信は行わない。']
]
export const studies = [
  ...parts.map(([id,title,item,summary])=>({level:3,id,title,items:[item],summary})),
  ...[comparisons,expressions].flatMap((rows,i)=>rows.map(([id,title,a,b,summary])=>
    ({level:4+i,id,title,items:[a,b],summary}))),
  ...screens.map(s=>({level:6,id:s.id,title:s.title,items:[s.id],summary:s.summary})),
  ...paths.map(([id,title,items,summary])=>({level:7,id,title,items,summary}))
]
export const group = s => s.level===6 ? 'screen-'+byId[s.id].product : 'level-'+s.level
export const storyId = s => group(s)+'--'+s.id
export const address = id => './?path=/story/'+id
export const screenId = id => 'screen-'+byId[id].product+'--'+id
export const external = s => ['reader','lp'].includes(s.product)
  ? 'https://yamaguchiyoshito.github.io/vivia-'+s.product+'/'+(s.hash ?? '#'+s.id) : null
