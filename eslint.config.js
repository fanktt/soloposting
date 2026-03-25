import antfu from '@antfu/eslint-config'

export default antfu({
  formatters: true,
  vue: true,
  ignores: ['docs/**', '.factory/settings.json', 'CLAUDE.md', 'AGENTS.md'],
})
