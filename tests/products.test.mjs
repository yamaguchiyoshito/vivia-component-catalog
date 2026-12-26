import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {audit,check,download,importSynthetic,materialize,update,verifyStories} from '../tools/products.mjs'

const repo=fileURLToPath(new URL('../', import.meta.url))
const json = data => Buffer.from(JSON.stringify(data,null,2)+'\n')
const sha = data => createHash('sha256').update(data).digest('hex')
const dataPath = (root,id) => join(root,'src/atlas/data',id+'.json')
const data = (root,id) => JSON.parse(readFileSync(dataPath(root,id)))
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'vivia-products-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  cpSync(join(repo,'src/atlas/data'),join(root,'src/atlas/data'),{recursive:true})
  cpSync(join(repo,'products.lock.json'),join(root,'products.lock.json'))
  mkdirSync(join(root,'public/lp'),{recursive:true})
  return root
}

test('four local definitions and two public products are checked offline',()=>{
  const lock=check()
  assert.deepEqual(Object.keys(lock),['reader','lp'])
  assert.equal(Object.keys(lock.reader.sha256).length,19)
  assert.equal(Object.keys(lock.lp.sha256).length,7)
  assert.deepEqual(['reader','lp','app','capture'].map(id=>data(repo,id).screens.length),[18,3,2,2])
})

test('contract rejects injected markup, links, identifiers, unknown fields and duplicate keys',()=>{
  for (const title of ['<script>','\n記事','../file.js','https://example.org','a'.repeat(40),'＠例','氏名\u202e','&#60;','']) {
    const candidate=data(repo,'app')
    candidate.screens[0].title=title
    assert.throws(()=>verifyStories('app',json(candidate)))
  }
  const candidate=data(repo,'capture')
  candidate.screens[0].url='unexpected'
  assert.throws(()=>verifyStories('capture',json(candidate)))
  assert.throws(()=>verifyStories('capture',Buffer.from(json(candidate).toString().replace('"schema": 1','"schema": 1, "schema": 1'))),/canonical/)
})

test('only exact paths, anchors, IDs, counts and product names are permitted',()=>{
  for (const [id,field,value] of [['reader','id','constructor'],['reader','source','../src/index.js'],
    ['lp','source','src/site.css'],['lp','hash','#unknown'],['app','source','file']]) {
    const d=data(repo,id)
    d.screens[0][field]=value
    assert.throws(()=>verifyStories(id,json(d)))
  }
  const swapped=data(repo,'reader')
  swapped.screens[1]=swapped.screens[0]
  assert.throws(()=>verifyStories('reader',json(swapped)))
  assert.throws(()=>verifyStories('app',json(data(repo,'capture'))))
})

test('unreviewed lock paths or changed definitions block the check',t=>{
  const root=fixture(t)
  const lock=check(root)
  lock.lp.sha256['../extra']=sha('bad')
  writeFileSync(join(root,'products.lock.json'),json(lock))
  assert.throws(()=>check(root))
  delete lock.lp.sha256['../extra']
  writeFileSync(join(root,'products.lock.json'),json(lock))
  const changed=data(root,'lp')
  changed.screens[0].summary='水面'
  writeFileSync(dataPath(root,'lp'),json(changed))
  assert.throws(()=>check(root),/digest/)
})

test('synthetic imports require a reviewed digest, safe file and matching schema',t=>{
  const root=fixture(t)
  const path=join(root,'candidate.json')
  const candidate=data(root,'app')
  const before=json(candidate)
  candidate.screens[0].title='時点の選択'
  const bytes=json(candidate)
  writeFileSync(path,bytes)
  assert.throws(()=>importSynthetic(root,'app',path,sha(before)),/Approval/)
  assert.throws(()=>importSynthetic(root,'reader',path,sha(bytes)))
  assert.throws(()=>importSynthetic(root,'capture',path,sha(bytes)))
  symlinkSync(path,path+'.link')
  assert.throws(()=>importSynthetic(root,'app',path+'.link',sha(bytes)))
  assert.deepEqual(readFileSync(dataPath(root,'app')),before)
  importSynthetic(root,'app',path,sha(bytes))
  assert.deepEqual(readFileSync(dataPath(root,'app')),bytes)
  check(root)
})

test('failed materialization leaves last known output undisturbed',async t=>{
  const root=fixture(t)
  const output=join(root,'public/lp/pond.webp')
  writeFileSync(output,'last good')
  const urls=[]
  await assert.rejects(materialize(root,async url=>{ urls.push(url);return Buffer.from('{}') }))
  assert.equal(urls.length,2)
  assert.ok(urls.every(url=>/^https:\/\/raw\.githubusercontent\.com\/yamaguchiyoshito\/vivia-(lp|reader)\/[a-f0-9]{40}\/catalog\/stories.json$/.test(url)))
  assert.equal(readFileSync(output,'utf8'),'last good')
})

test('approved public revision and matching Reader labels update metadata without evaluating remote code',async t=>{
  const root=fixture(t)
  const candidate=data(root,'reader')
  candidate.screens[0].summary='一節から読む。'
  const registry=candidate.screens.map(s=>"experience('"+s.id+"','"+s.title+"','day',()=>import('../experiences/"+s.source.split('/').at(-2)+"/index.js'),mock)").join('\n')
  const main='a'.repeat(40), stories='b'.repeat(40)
  const get=async url=>{
    if (url.endsWith('catalog/stories.json')) return json(candidate)
    if (url.endsWith('app/experiences.js')) return Buffer.from(registry)
    return Buffer.from('throw Error("must not execute")')
  }
  await update(root,'reader',main,stories,get)
  assert.equal(check(root).reader.revision,main)
  assert.equal(check(root).reader.stories,stories)
  assert.deepEqual(data(root,'reader'),candidate)
  candidate.screens[0].title='存在しない体験'
  await assert.rejects(update(root,'reader',main,stories,get),/experience/)
  assert.notEqual(data(root,'reader').screens[0].title,candidate.screens[0].title)
  check(root)
})

test('audit and updates never fetch a user-provided URL or a synthetic product',async t=>{
  const root=fixture(t)
  const urls=[]
  const get=async url=>{urls.push(url);return Buffer.from('{"commit":{"sha":"main"}}')}
  await assert.rejects(update(root,'app','a'.repeat(40),'b'.repeat(40),get))
  await assert.rejects(update(root,'reader','main','b'.repeat(40),get))
  await assert.rejects(update(root,'../lp','a'.repeat(40),'b'.repeat(40),get))
  assert.deepEqual(urls,[])
  await assert.rejects(audit(root,get),/branch/)
  assert.ok(urls.every(s=>s.startsWith('https://api.github.com/repos/yamaguchiyoshito/vivia-reader/branches/')))
})

test('raw host retry preserves the exact file and revision',async()=>{
  const revision='c'.repeat(40), calls=[]
  const bytes=await download('https://raw.githubusercontent.com/yamaguchiyoshito/vivia-lp/'+revision+'/src/pond.webp',
    async (url,opts)=>{
      calls.push(url)
      assert.equal(opts.redirect,'error')
      if (calls.length===1) return new Response(null,{status:503})
      assert.equal(opts.headers.Accept,'application/vnd.github.raw+json')
      return new Response('fixed')
    },async()=>{})
  assert.equal(calls[1],'https://api.github.com/repos/yamaguchiyoshito/vivia-lp/contents/src/pond.webp?ref='+revision)
  assert.equal(bytes.toString(),'fixed')
})

test('UI metadata fallback does not switch to the head of the branch',async()=>{
  const fixed='a'.repeat(40)
  const seen=[]
  await download('https://raw.githubusercontent.com/yamaguchiyoshito/vivia-ui/'+fixed+'/packages/tokens/manifest.json',
    async url=>{seen.push(url);return seen.length===1?new Response(null,{status:503}):new Response('{}')},async()=>{})
  assert.equal(seen[1],'https://api.github.com/repos/yamaguchiyoshito/vivia-ui/contents/packages/tokens/manifest.json?ref='+fixed)
})
