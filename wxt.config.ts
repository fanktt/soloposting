import { defineConfig } from 'wxt'

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  manifest: ({ browser }) => ({
    name: 'Solo Posting',
    permissions: [
      'identity',
      'storage',
      'contextMenus',
      'tabs',
      ...(browser !== 'firefox' ? ['sidePanel'] : []),
    ],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'soloposting@extension',
          strict_min_version: '109.0',
          data_collection_permissions: {
            required: ['none'],
          },
        },
      },
    }),
  }),
})
