import { defineConfig } from 'wxt'

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  vite: () => ({
    build: {
      // Vite 8 defaults CSS minification to lightningcss, which doesn't
      // recognize ::highlight() yet and warns on every build. esbuild
      // minifies it silently and correctly.
      cssMinify: 'esbuild',
    },
  }),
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
          strict_min_version: '140.0',
          data_collection_permissions: {
            required: ['none'],
          },
        },
        // data_collection_permissions on Android requires Firefox 142
        // (desktop supports it from 140)
        gecko_android: {
          strict_min_version: '142.0',
        },
      },
    }),
  }),
})
