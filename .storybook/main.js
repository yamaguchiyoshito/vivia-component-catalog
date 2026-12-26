export default {
  stories: ['../src/**/*.stories.js'],
  framework: '@storybook/html-vite',
  staticDirs: ['../public'],
  core: {disableTelemetry: true, disableWhatsNewNotifications: true},
  async viteFinal(config) {
    return {...config, base: './'}
  }
}
