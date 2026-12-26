import { renderCatalog } from './catalog.js'

export default { title: 'Vivia', id: 'vivia' }
export const Overview = { name: '見本帳', render: () => renderCatalog('overview') }
export const Tokens = { name: '余白と形', render: () => renderCatalog('tokens') }
export const Reading = { name: '文字と長文', render: () => renderCatalog('reading') }
export const Controls = { name: 'ボタンとアイコン', render: () => renderCatalog('controls') }
export const Forms = { name: '入力と選択', render: () => renderCatalog('forms') }
export const Motion = { name: '時計と動き', render: () => renderCatalog('motion') }
export const Fullscreen = { name: '全画面表示', render: () => renderCatalog('fullscreen') }
export const Changes = { name: '配布版の比較', render: () => renderCatalog('changes') }
