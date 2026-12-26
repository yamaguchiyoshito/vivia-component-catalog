import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {join} from 'node:path'
import {mkdtempSync,rmSync,readFileSync,mkdirSync,cpSync,appendFileSync,readdirSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {stage,files} from '../tools/capture-runtime.mjs'
import {difference} from './parity.mjs'
import {PNG} from 'pngjs'

test('Capture exports unmodified UI and keeps the real data adapter test-only',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'catalog-capture-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const root='vendor/capture'
  await stage({root,dir})
  assert.equal(files.length,10)
  assert.deepEqual(readdirSync(dir).sort(),[...files,'db.js','index.html','start.js'].sort())
  const read=(folder,path)=>readFileSync(join(folder,path))
  for(const path of files)assert.deepEqual(read(dir,path),read(root+'/extension',path))
  assert.doesNotMatch(read(dir,'db.js').toString(),/indexedDB|fetch\(/i)
  assert.notDeepEqual(read(dir,'db.js'),read(root+'/extension','db.js'))
})

test('unreviewed product bytes prevent staging even if the UI still looks the same',async t=>{
  const root=mkdtempSync(join(tmpdir(),'catalog-tamper-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const dir=join(root,'out')
  mkdirSync(dir)
  cpSync('vendor/capture/extension',join(root,'extension'),{recursive:true})
  appendFileSync(join(root,'extension/preview.js'),'\n')
  await assert.rejects(stage({root,dir}),/Unreviewed Capture input/)
  assert.deepEqual(readdirSync(dir),[])
})

test('one channel of one pixel is a regression',()=>{
  const pixels=new PNG({width:5,height:5})
  pixels.data.fill(255)
  const original=PNG.sync.write(pixels)
  assert.equal(difference(original,original),0)
  pixels.data[8]--
  assert.equal(difference(original,PNG.sync.write(pixels)),1)
})

test('no secondary renderer for product or component screens',()=>{
  for(const file of ['reader','lp','private-samples','parts']){
    for(const ext of ['js','css'])assert.equal(existsSync('src/atlas/'+file+'.'+ext),false)
  }
  assert.equal(existsSync('public/runtime/app'),false)
})
