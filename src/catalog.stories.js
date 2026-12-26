import {renderCatalog} from './catalog.js'
export default {title:'見本帳/vivia.', id:'vivia'}
export const Overview = {name:'見本帳',render:()=>renderCatalog('overview')}
export const Changes = {name:'配布版の比較',render:()=>renderCatalog('changes')}
