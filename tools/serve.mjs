import {createServer} from 'node:http'
import {readFile,realpath} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
import {once} from 'node:events'

const prefix='/vivia-component-catalog/'
const types={'.webp':'image/webp','.jpg':'image/jpeg','.txt':'text/plain','.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript',
  '.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon'}
export async function serve({root=resolve('storybook-static'),reader,lp,privateRoot,route,images=new Map()}={}) {
  const mounts=[]
  // Only generated sites are mounted. Never serve a product checkout.
  for(const [path,dir] of [[prefix+'runtime/'+(route?'app/':'capture/'),privateRoot && resolve(privateRoot,route?'app':'capture')],['/vivia-reader/',reader],['/vivia-lp/',lp],[prefix,root]]){
    if(dir) mounts.push([path,await realpath(dir)])
  }
  const server=createServer(async (req,res)=>{
    try {
      const host='127.0.0.1:'+server.address().port
      if(req.method!=='GET'||req.headers.host!==host||req.headers['sec-fetch-site']==='cross-site'||
        (req.headers.origin && !['http://'+host,'null'].includes(req.headers.origin))) throw Error()
      const path=decodeURIComponent(new URL(req.url,'http://'+host).pathname)
      const send=(type,body)=>{
        res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
          ...(path.startsWith(prefix+'runtime/capture/')?{
            'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"
          }:{}),
          'Referrer-Policy':'no-referrer','X-Frame-Options':'SAMEORIGIN'})
        res.end(body)
      }
      if(path===prefix+'runtime.json') return send('application/json',JSON.stringify({pinned:Boolean(lp&&reader),complete:Boolean(privateRoot)}))
      if(images.has(path)) return send('image/jpeg',images.get(path))
      const api=route?.(path)
      if(api) return send(api.type,api.body??await readFile(api.file))
      const mount=mounts.find(([base])=>path.startsWith(base))
      if(!mount) throw Error()
      const [base,dir]=mount
      const file=resolve(dir,path.slice(base.length)+(path.endsWith('/')?'index.html':''))
      if(!file.startsWith(dir+sep)||!types[extname(file)]||await realpath(file)!==file) throw Error()
      return send(types[extname(file)],await readFile(file))
    } catch { res.writeHead(404).end() }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  return {base:origin+prefix,origin,close:()=>server.close()}
}
