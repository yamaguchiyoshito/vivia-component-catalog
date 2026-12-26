import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lstatSync, mkdirSync, readFileSync, writeFileSync, renameSync, rmSync, mkdtempSync, readdirSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

// Copy the extension documents verbatim, including every script that draws or edits them.
// The catalog has no extension permissions. Only the data/host adapter occupies db.js.
const pins = {
  'preview.html':'fbd77e4e7be24b2fb7dfc85216568f77ee86eece4df025a2f9b6adb724228345',
  'kindle.html':'ab03587dbedbe46c99e4525cba5b679949d225574983ca96e7d6edce0113c035',
  'preview.css':'8f9b19d0f54134ae2e8f30cec99281599a0473b64ce8cd329deb39e15b516965',
  'vivia-controls.css':'712edf172dbab65e0c330eedeb227b5e505608c60f5f592a89a549337e269121',
  'preview.js':'e5f044fcc0769430ef4e931cb4ba04b3598dbbfa6e6a8c8296926932a527059d',
  'publish.js':'ef367b7b91ad6cb848e7b7f80d3d0d00eb63387c9fd2dd787e4c90ff15ac9b43',
  'zip.js':'a33b81aa63799a9c717fe053bd78cf4aaf6e3c79bcbc7aa6e7994e52a1234147',
  'kindle-sync.js':'27fe0917e5cc61fa5991c5b360a2544f61ad2151e22f1f20e44cc9b66bc7258f',
  'kindle-output.js':'f8b50a07de35c723891feaeba42a1c981f9b7cf4da2c604c9d93c43d3cabc85e',
  'kindle-preview.js':'6fa7c112a0c9df825f6307fb49ee464d9b78d7effd1c69085ae5c88a64cf5bdb',
  'db.js':'f056a661cbf4fae22a04d6a95b87c7b3a1c055ae26d83b908415129c62fcdb4a'
}
export const files = Object.freeze(Object.keys(pins).filter(name=>name!=='db.js'))

// This function also supplies the control run with the same invented drafts.
function fixtures() {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 180
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#eef5ed'
  ctx.fillRect(0,0,640,180)
  ctx.fillStyle = '#35665f'
  for (const [i,h] of [35,58,44,78,94,81,119].entries()) ctx.fillRect(i*85+42,151-h,46,h)
  const messages = [{blocks:[
    {type:'text',text:'七日間、同じ通りで立ち止まった人を数えた。最も多かったのは日曜日の午後だった。'},
    {type:'figure',id:'week',caption:'月曜から日曜までの観察記録（架空の例）'}
  ]}]
  const draft = {
    id:'capture-preview', ready:true, createdAt:Date.now(), uploads:{},
    data:{title:'雨上がりの通り',sourceUrl:'https://example.invalid/conversation',messages},
    original:structuredClone(messages)
  }
  const book = {
    asin:'B000000001', title:'散歩の記録（架空の本）', author:'記録室', status:'UNVERIFIED',
    date:'2026-01-01', actual:[2,2], items:[
      {id:'note-1', page:12, quote:'道の端から、春が始まる。', memo:'石の隙間に注目。'},
      {id:'note-2', page:31, quote:'夕方の影が、もう一本の道をつくる。', memo:'時刻を変えて同じ道を歩く。'}
    ]
  }
  const batch = {
    id:'capture-kindle', kind:'kindle', ready:true, createdAt:Date.now(), title:book.title,
    order:[book.asin], books:{[book.asin]:{title:book.title,status:book.status}}
  }
  return {drafts:[draft,batch],images:[[draft.id,'week',canvas.toDataURL()],[batch.id,book.asin,book]]}
}

function memoryAdapter({drafts,images}) {
  const copy = value => structuredClone(value)
  const rows = new Map(drafts.map(d=>[d.id,d]))
  const key = (id,field) => JSON.stringify([id,field])
  const blobs = new Map(images.map(([id,field,value])=>[key(id,field),value]))
  // Configure the host before exposing any drafts. The product can still validate
  // inputs and handle a rejected request using its own error messages and controls.
  const blocked = ()=>{ throw Error('見本帳では外部への保存や転記は行いません。') }
  const deny = async ()=>blocked()
  globalThis.chrome ??= {}
  const tabs = {create:deny,get:deny,remove:deny,onActivated:{addListener(){},removeListener(){}}}
  Object.defineProperty(globalThis.chrome,'tabs',{value:tabs})
  Object.defineProperty(globalThis.chrome,'scripting',{value:{executeScript:deny}})
  Object.defineProperty(globalThis,'fetch',{value:deny})
  Object.defineProperty(URL,'createObjectURL',{value:blocked})
  Object.defineProperty(navigator,'clipboard',{value:{writeText:deny}})
  Object.defineProperty(navigator,'locks',{value:{request:async (name,...args)=>args.at(-1)({name})}})
  const block = event=>{
    const link = event.target.closest?.('a[href]')
    if (link && (link.hasAttribute('download') || !/^(kindle|preview)\.html(#capture-(preview|kindle))?$/.test(link.getAttribute('href')))) {
      event.preventDefault()
    }
  }
  for (const type of ['click','auxclick','contextmenu','dragstart']) document.addEventListener(type,block,true)
  // Keep native submission from navigating, but let the product's submit handler run.
  document.addEventListener('submit',event=>event.preventDefault(),true)
  const click = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function () {
    if (!this.hasAttribute('download')) click.call(this)
  }

  globalThis.ViviaDB = {
    get:async id=>copy(rows.get(id)),
    put:async row=>{ rows.set(row.id,copy(row)) },
    list:async ()=>copy([...rows.values()]),
    image:async (id,field)=>copy(blobs.get(key(id,field))),
    putImage:async (id,field,data)=>{ blobs.set(key(id,field),copy(data)) },
    imageKeys:async id=>[...blobs.keys()].map(k=>JSON.parse(k)).filter(([owner])=>owner===id),
    expire:async ()=>{}
  }
}

// Test-only standalone run. Use a fresh disposable browser context on loopback.
// The unmodified extension DB writes the generated fixtures before opening the product.
async function seedReference({drafts,images}) {
  if (location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') throw Error('Loopback only')
  for (const row of drafts) await ViviaDB.put(row)
  for (const [id,field,value] of images) await ViviaDB.putImage(id,field,value)
}

function openDocument() {
  const kindle = location.hash === '#capture-kindle'
  location.replace(kindle ? 'kindle.html#capture-kindle' : 'preview.html#capture-preview')
}

function copy(root,dir,names) {
  const source = join(root,'extension')
  for (const path of [root,source]) assert.ok(lstatSync(path).isDirectory())
  const reviewed = new Map()
  for (const [name,expected] of Object.entries(pins)) {
    const path = join(source,name)
    const stat = lstatSync(path)
    assert.ok(stat.isFile() && stat.size<=1024*1024)
    const bytes = readFileSync(path)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),expected,'Unreviewed Capture input: '+name)
    reviewed.set(name,bytes)
  }
  mkdirSync(dir,{recursive:true})
  assert.ok(lstatSync(dir).isDirectory())
  for (const name of names) writeFileSync(join(dir,name),reviewed.get(name),{flag:'wx'})
}

function write(dir,name,text) {
  writeFileSync(join(dir,name),text+'\n',{flag:'wx'})
}

export async function stage({root,dir}) {
  copy(root,dir,files)
  write(dir,'db.js',`(${memoryAdapter})((${fixtures})())`)
  write(dir,'index.html','<!doctype html><meta charset="utf-8"><script src="start.js"></script>')
  write(dir,'start.js',`(${openDocument})()`)
}

export async function reference({root,dir}) {
  copy(root,dir,[...files,'db.js'])
  write(dir,'index.html','<!doctype html><meta charset="utf-8"><script src="db.js"></script><script src="start.js"></script>')
  write(dir,'start.js',`(${seedReference})((${fixtures})()).then(${openDocument})`)
}

export async function exercise({frame,id,phase}) {
  assert.ok(['capture-preview','capture-kindle'].includes(id))
  assert.ok(['ready','act'].includes(phase))
  const find = selector=>frame.locator(selector)
  const kindle = id === 'capture-kindle'
  await find(kindle ? '#items article' : 'figure button').first().waitFor()
  if (phase === 'ready') {
    assert.equal(await find('#save.vv-primary').count(),1)
    if (kindle) {
      assert.equal(await find('#items article').count(),2)
      assert.ok(await find('#warning').isVisible())
      assert.equal(await find('#accept').isChecked(),false)
    } else {
      await find('figure img').scrollIntoViewIfNeeded()
      await frame.waitForFunction(()=>document.querySelector('figure img')?.naturalWidth>0)
      await find('figure img').evaluate(img=>img.decode())
      assert.equal(await find('#summary').innerText(),'回答 1 件　／　図 1 点')
      assert.ok(await find('#revert').isDisabled())
    }
  } else if (kindle) {
    // Validation must reject an unconfirmed book before reaching Chrome or Cosense.
    await find('#save').click()
    await find('#result').filter({hasText:'取得状態を確認してください'}).waitFor()
    await find('#accept').check()
    const choices = find('#items input[type=checkbox]')
    await find('#none').click()
    assert.equal(await find('#items input:checked').count(),0)
    await find('#all').click()
    assert.equal(await find('#items input:checked').count(),2)
    await choices.first().uncheck()
    await find('#preview summary').click()
    await find('#text').filter({hasText:'夕方の影'}).waitFor()
    assert.doesNotMatch(await find('#text').textContent(),/道の端/)
    assert.ok(await find('#accept').isChecked())
  } else {
    const button = find('figure button')
    await find('#source').uncheck()
    await button.click()
    assert.ok(await find('figure img').isHidden())
    assert.match(await find('#summary').textContent(),/1 点は削除/)
    await button.click()
    assert.ok(await find('figure img').isVisible())
    assert.ok(await find('#revert').isDisabled())
    await button.click()
    assert.ok(await find('#revert').isEnabled())
    await frame.waitForFunction(async()=> (await ViviaDB.get('capture-preview')).data.messages[0].blocks[1].removed)
    await find('#edit-status').filter({hasText:'編集を下書きに保存しました'}).waitFor()
    assert.ok(await find('figure img').isHidden())
  }
  await frame.evaluate(async()=>{
    await document.fonts.ready
    window.scrollTo(0,0)
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
}

// The only browser entry points in the Pages artifact are the ten product
// files and the in-memory adapter. The real DB is a test input only.
if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const root=fileURLToPath(new URL('../vendor/capture',import.meta.url))
  const base=resolve('public/runtime')
  mkdirSync(base,{recursive:true})
  assert.ok(lstatSync(base).isDirectory())
  assert.ok(readdirSync(base).every(path=>path==='capture'))
  const dir=mkdtempSync(resolve('.materialize-capture-'))
  try {
    await stage({root,dir})
    assert.deepEqual(readdirSync(dir).sort(),[...files,'db.js','index.html','start.js'].sort())
    rmSync(join(base,'capture'),{force:true,recursive:true})
    renameSync(dir,join(base,'capture'))
  } finally { rmSync(dir,{force:true,recursive:true}) }
}
