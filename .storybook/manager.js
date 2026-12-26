import { addons } from 'storybook/manager-api'
import { create } from 'storybook/theming/create'

addons.setConfig({
  layoutCustomisations: {showPanel: () => false},
  sidebar: {showRoots: false},
  theme: create({
    base: 'light',
    brandTitle: 'vivia. 見本帳',
    brandUrl: './?path=/story/vivia--overview',
    brandTarget: '_self',
    brandImage: './vivia.svg',
    colorPrimary: '#37644b', colorSecondary: '#37644b',
    barSelectedColor: '#37644b', appBg: '#eef1e8', appBorderColor: '#d6dfd3',
    fontBase: 'system-ui, sans-serif', textColor: '#243c30'
  })
})
