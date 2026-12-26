import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
import {once} from 'node:events'

export async function serve() {
  const root = resolve('storybook-static')
  const prefix = '/vivia-component-catalog/'
  const mime = {'.webp':'image/webp','.jpg':'image/jpeg','.txt':'text/plain','.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript',
    '.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png',
    '.woff2':'font/woff2','.woff':'font/woff','.ico':'image/x-icon'}
  const server = createServer(async (req,res) => {
    try {
      const url = new URL(req.url,'http://localhost')
      const path = resolve(root,decodeURIComponent(url.pathname.slice(prefix.length))+(url.pathname.endsWith('/')?'index.html':''))
      if (!url.pathname.startsWith(prefix) || !path.startsWith(root + sep)) throw Error()
      const data = await readFile(path)
      res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'}).end(data)
    } catch { res.writeHead(404).end() }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  return {base:'http://127.0.0.1:'+server.address().port+prefix,close:()=>server.close()}
}
