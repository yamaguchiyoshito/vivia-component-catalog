import {external} from './model.js'

// Public pages point at the two deployed products. Only a loopback server may
// opt in to mounted builds. No remote origin or URL is accepted from the host.
async function host() {
  if(location.hostname==='127.0.0.1') {
    try {
      const response=await fetch('./runtime.json',{cache:'no-store',redirect:'error'})
      if(response.ok){
        const mode=await response.json()
        if(mode?.pinned===true) return {local:true,complete:mode.complete===true}
      }
    } catch { /* A plain static server has no mounted builds. */ }
  }
  return {local:false,complete:false}
}
export const environment=host()
export function source(item,mode) {
  const url=external(item)
  if(item.product==='capture') return './runtime/capture/index.html#'+item.id
  if(!mode.local) return url
  if(url) return new URL(url).pathname+new URL(url).hash
  if(!mode.complete) return null
  return './runtime/'+item.product+'/index.html#'+item.id
}
