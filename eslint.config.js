import antfu from '@antfu/eslint-config'

export default antfu({
  formatters: true,
  vue: true,
  ignores: [
    'docs/**',
    'CLAUDE.md',
    'CLAUDE.original.md',
    'AGENTS.md',
  ],
})
