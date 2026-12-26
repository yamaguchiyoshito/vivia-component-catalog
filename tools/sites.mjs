import {resolve,join} from 'node:path'
import {readFileSync,realpathSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {check} from './products.mjs'

const repo=fileURLToPath(new URL('../',import.meta.url))

export function sites(root=repo) {
  const dirs={}
  for(const id of ['lp','reader']){
    const folder=process.env['VIVIA_'+id.toUpperCase()+'_SITE'] || join(root,'.sites',id)
    const dir=realpathSync(folder)
    assert.ok(readFileSync(join(dir,'index.html'),'utf8').length>200)
    dirs[id]=dir
  }
  return dirs
}

export function buildSites({lp,reader,output=join(repo,'.sites')}) {
  const lock=check(repo)
  for(const [id,root] of Object.entries({lp,reader})){
    const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
    assert.equal(git('rev-parse','HEAD'),lock[id].revision,id+' checkout')
    assert.equal(git('status','--porcelain','--untracked-files=all'),'',id+' working tree')
    for (const [file,digest] of Object.entries(lock[id].sha256))
      assert.equal(createHash('sha256').update(readFileSync(join(root,file))).digest('hex'),digest,file)
  }
  // The product commands own HTML, assets, CSS and every rendering engine.
  const run=(cwd,...args)=>execFileSync(process.execPath,args,{cwd,stdio:'inherit'})
  run(lp,'tools/build.mjs')
  run(reader,'tools/build/stage-site.mjs',resolve(output,'reader'))
  return {lp:join(lp,'dist'),reader:resolve(output,'reader')}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {lp}=buildSites({reader:resolve('.products/reader'),lp:resolve('.products/lp')})
  const {cpSync}=await import('node:fs')
  cpSync(lp,resolve('.sites/lp'),{recursive:true,errorOnExist:true,force:false})
}
