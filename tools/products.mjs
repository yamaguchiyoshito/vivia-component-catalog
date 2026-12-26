// Public products own their story descriptions. No imported file is evaluated as code.
import {createHash} from 'node:crypto'
import {lstatSync, mkdtempSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'

const project = fileURLToPath(new URL('../',import.meta.url))
const publicIds = ['reader','lp']
const localIds = ['app','capture']
const readerIds = 'shidoku rail map strata zukan wandering rain ripple shoreline sky galaxy fog garden shoka trail islands discovery observe'.split(' ')
const lpSections = {cover:['src/light.js','#top'], routes:['src/index.html','#reader'], install:['src/index.html','#capture']}
const ids = {reader:readerIds,lp:Object.keys(lpSections),app:['app-timeline','app-review'],capture:['capture-preview','capture-kindle']}
const readerDir = id => ({shidoku:'reading',shoka:'shelf'})[id] ?? id
const readerFile = id => 'apps/reader/src/experiences/' + readerDir(id) + '/index.js'
const registry = 'apps/reader/src/app/experiences.js'
const images = ['pond.webp','reading.webp','concept-symbol-ivory.svg','NOTICE.txt']
const sources = {
  reader:[registry,...readerIds.map(readerFile)],
  lp:['src/index.html','src/site.css','src/light.js',...images.map(file=>'src/'+file)]
}
const storyPath = 'catalog/stories.json'
const dataDir = 'src/atlas/data'
const dataPath = id => dataDir + '/' + id + '.json'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const canonical = data => Buffer.from(JSON.stringify(data,null,2)+'\n')
const revision = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value)
const digest = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
const limit = 1024*1024
function ensure(ok,reason) {
  if (!ok) throw new Error(reason)
}
function exactKeys(obj,keys) {
  ensure(obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj,k)), 'Unexpected fields')
}
function parse(bytes) {
  ensure(Buffer.isBuffer(bytes) && bytes.length <= 65536, 'Expected a small JSON file')
  let value
  try { value = JSON.parse(bytes.toString('utf8')) } catch { throw new Error('Invalid JSON') }
  // Also rejects duplicate keys, escaped payloads, a BOM and non-UTF8 input.
  ensure(canonical(value).equals(bytes),'Expected canonical JSON')
  return value
}
function read(path, max=65536) {
  const stat = lstatSync(path)
  ensure(stat.isFile() && stat.size <= max, 'Expected a bounded regular file')
  return readFileSync(path)
}
function checkedDir(root,path) {
  let dir=root
  for (const segment of path.split('/')) {
    dir=join(dir,segment)
    ensure(lstatSync(dir).isDirectory(),'Expected a directory without symlinks')
  }
  return dir
}

export function verifyStories(id,bytes) {
  ensure(Object.hasOwn(ids,id),'Unknown product')
  const value = parse(bytes)
  exactKeys(value,['schema','product','screens'])
  ensure(value.schema === 1 && value.product === id && Array.isArray(value.screens) &&
    value.screens.length === ids[id].length,'Unexpected product, schema or screen count')
  const text = {title:36,summary:140,expression:36,component:36,action:140}
  const fields = ['id',...Object.keys(text)]
  if (publicIds.includes(id)) fields.push('source')
  if (id==='lp') fields.push('hash')
  value.screens.forEach((s,i)=>{
    exactKeys(s,fields)
    ensure(s.id===ids[id][i], 'Unexpected screen identifier or order')
    if (id==='reader') ensure(s.source===readerFile(s.id),'Invalid Reader source')
    if (id==='lp') ensure(s.source===lpSections[s.id][0] && s.hash===lpSections[s.id][1],'Invalid LP source or anchor')
    for (const [key,max] of Object.entries(text)) {
      const str=s[key]
      ensure(typeof str==='string' && str.length<=max && str.trim()===str &&
        /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ー。、・「」『』（）！？〜　 ]+$/u.test(str),
        'Expected a short Japanese caption without markup or identifiers')
    }
  })
  return value
}

export function check(root=project) {
  checkedDir(root,dataDir)
  const lock = parse(read(join(root,'products.lock.json')))
  exactKeys(lock,publicIds)
  for (const id of [...publicIds,...localIds]) {
    const data=read(join(root,dataPath(id)))
    verifyStories(id,data)
    if (localIds.includes(id)) continue
    const pin=lock[id]
    exactKeys(pin,['revision','stories','storiesSha256','sha256'])
    ensure(revision(pin.revision) && revision(pin.stories),'Expected full commit SHA')
    ensure(sha(data)===pin.storiesSha256, id+' story digest mismatch')
    exactKeys(pin.sha256,sources[id])
    ensure(Object.values(pin.sha256).every(digest),id+' invalid source digest')
  }
  return lock
}

export async function download(url,request=fetch,wait=delay) {
  const fail = () => new Error('Download failed: '+url)
  // If the raw host is unavailable, use the same immutable path via the contents API.
  const source = url.match(/^https:\/\/raw\.githubusercontent\.com\/yamaguchiyoshito\/vivia-(reader|lp|ui)\/([0-9a-f]{40})\/(.+)$/)
  const fallback = source && 'https://api.github.com/repos/yamaguchiyoshito/vivia-'+source[1]+'/contents/'+source[3]+'?ref='+source[2]
  for (let attempt=1;attempt<=4;attempt++) {
    let response
    try {
      const alt=fallback && attempt%2===0
      response=await request(alt ? fallback : url,{
        redirect:'error',signal:AbortSignal.timeout(25000),
        headers:alt ? {Accept:'application/vnd.github.raw+json'} : {}
      })
      if (response.ok) {
        const chunks=[]
        let size=0
        for await (const chunk of response.body) {
          size+=chunk.length
          if (size>limit) throw fail()
          chunks.push(chunk)
        }
        return Buffer.concat(chunks)
      }
      await response.body?.cancel()
    } catch {
      // Network errors and timeouts are retried. Do not log response bodies.
    }
    if (attempt===4 || (!fallback && response && !response.ok && response.status<500 && ![408,429].includes(response.status))) throw fail()
    await wait(500 * 2**(attempt-1))
  }
}

function verifyAssets(files) {
  for (const name of ['pond.webp','reading.webp']) {
    const img=files['src/'+name]
    ensure(img.toString('ascii',0,4)==='RIFF' && img.toString('ascii',8,12)==='WEBP' &&
      img.readUInt32LE(4)+8===img.length,'Invalid WebP')
  }
  // The identity mark is a Design System asset. Changes require a separate brand review.
  ensure(sha(files['src/concept-symbol-ivory.svg'])==='17a4d035297bdad97bbfb516e6c2e552c0548aa3838b98c1d035dcd5f6044a07','Review the LP identity mark')
  ensure(files['src/NOTICE.txt'].toString().startsWith('MIT License'),'Missing asset license')
}

function verifyRegistry(bytes,screens) {
  const entries = [...bytes.toString().matchAll(/^\s*experience\('([^']+)','([^']+)','[^']+',\(\)=>import\('\.\.\/experiences\/([^/?]+)\/index\.js/gm)]
  ensure(entries.length===screens.length && entries.every((entry,i)=>
    entry[1]===screens[i].id && entry[2]===screens[i].title && entry[3]===readerDir(screens[i].id)),
    'Review Reader experience IDs, paths and labels')
}

async function snapshot(id,main,stories,get) {
  ensure(publicIds.includes(id) && revision(main) && revision(stories),'Expected a public product and two full commit SHAs')
  const raw = (ref,name) => get('https://raw.githubusercontent.com/yamaguchiyoshito/vivia-'+id+'/'+ref+'/'+name)
  const data=await raw(stories,storyPath)
  const {screens}=verifyStories(id,data)
  const files={}
  for (let i=0;i<sources[id].length;i+=4) {
    await Promise.all(sources[id].slice(i,i+4).map(async file=>{ files[file]=await raw(main,file) }))
  }
  if (id==='reader') verifyRegistry(files[registry],screens)
  else verifyAssets(files)
  const sha256=Object.fromEntries(sources[id].map(file=>[file,sha(files[file])]))
  return {pin:{revision:main,stories,storiesSha256:sha(data),sha256},data,files}
}

function differences(previous,current) {
  const changed=sources[current.id].filter(f=>previous.sha256[f]!==current.pin.sha256[f])
  if (previous.storiesSha256!==current.pin.storiesSha256) changed.push(storyPath)
  return changed
}

// Stage checked files outside public/. Roll back earlier renames if replacement fails.
function replace(root,entries) {
  const staging=mkdtempSync(join(root,'.materialize-'))
  const installed=[]
  try {
    for (const [name,content] of Object.entries(entries)) {
      const dest=join(root,name)
      const old=join(staging,'old-'+installed.length)
      const next=join(staging,'next-'+installed.length)
      if (Buffer.isBuffer(content)) writeFileSync(next,content)
      else {
        mkdirSync(next)
        for (const file of images) writeFileSync(join(next,file),content['src/'+file])
      }
      const existing=lstatSync(dest,{throwIfNoEntry:false})
      if (existing) {
        ensure(Buffer.isBuffer(content)?existing.isFile():existing.isDirectory(),'Unsafe output target')
        renameSync(dest,old)
      }
      installed.push({dest,old,existing})
      renameSync(next,dest)
    }
  } catch (error) {
    for (const {dest,old,existing} of installed.reverse()) {
      rmSync(dest,{recursive:true,force:true})
      if (existing) renameSync(old,dest)
    }
    throw error
  } finally {
    rmSync(staging,{recursive:true,force:true})
  }
}

export async function materialize(root=project,get=download) {
  const lock=check(root)
  const results=await Promise.all(publicIds.map(async id=>{
    const {revision,stories}=lock[id]
    const current=await snapshot(id,revision,stories,get)
    const changes=differences(lock[id],{id,pin:current.pin})
    ensure(!changes.length,id+' mismatches: '+changes.join(', '))
    return current
  }))
  checkedDir(root,'public')
  replace(root,{'public/lp':results[1].files})
}

export async function audit(root=project,get=download) {
  const lock=check(root)
  const report=[]
  for (const id of publicIds) {
    const head=async branch=>{
      const url='https://api.github.com/repos/yamaguchiyoshito/vivia-'+id+'/branches/'+encodeURIComponent(branch)
      const data=JSON.parse((await get(url)).toString())
      ensure(revision(data.commit?.sha),'Invalid public branch')
      return data.commit.sha
    }
    const [main,stories]=await Promise.all([head('main'),head('catalog/stories')])
    const current=await snapshot(id,main,stories,get)
    report.push({id,main,stories,changes:differences(lock[id],{id,pin:current.pin})})
  }
  return report
}

export async function update(root,id,main,stories,get=download) {
  const lock=check(root)
  const current=await snapshot(id,main,stories,get)
  lock[id]=current.pin
  replace(root,{[dataPath(id)]:current.data,'products.lock.json':canonical(lock)})
}

export function importSynthetic(root,id,file,approval) {
  ensure(localIds.includes(id) && digest(approval),'Expected a synthetic example ID and approved SHA-256')
  check(root)
  const data=read(file)
  ensure(sha(data)===approval,'Approval mismatch')
  verifyStories(id,data)
  replace(root,{[dataPath(id)]:data})
}

function mirrorReader(dir) {
  return url=>{
    const [,id,ref,file]=url.match(/^https:\/\/raw\.githubusercontent\.com\/yamaguchiyoshito\/vivia-(reader|lp)\/([0-9a-f]{40})\/(.+)$/) ?? []
    ensure(id && (file===storyPath || sources[id].includes(file)),'Unknown mirror source')
    return read(join(dir,id,ref,file),limit)
  }
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [command,...args]=process.argv.slice(2)
  try {
    if (command==='check' && !args.length) check()
    else if (command==='audit' && !args.length) {
      const report=await audit()
      console.log(JSON.stringify(report,null,2))
      ensure(report.every(item=>!item.changes.length),'Upstream changes need review')
    } else if (command==='materialize' && (!args.length || (args.length===2 && args[0]==='--from' && args[1]))) {
      await materialize(project,args.length ? mirrorReader(resolve(args[1])) : download)
    } else if (command==='update' && args.length===3) await update(project,...args)
    else if (command==='import' && args.length===3) importSynthetic(project,...args)
    else throw new Error('Usage: node tools/products.mjs check | audit | materialize [--from DIR] | update PRODUCT MAIN STORIES | import PRODUCT FILE SHA256')
    console.log('products '+command+' OK')
  } catch (error) {
    console.error(command==='import' ? 'Synthetic import rejected. Review schema, path and approval.' : error.message)
    process.exitCode=1
  }
}
