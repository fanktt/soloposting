import antfu from '@antfu/eslint-config'

export default antfu({
  formatters: true,
  vue: true,
  ignores: [
    'docs/**',
    '.factory/settings.json',
    '.factory/commands/**',
    '.factory/skills/**',
    '.cursor/commands/**',
    '.cursor/skills/**',
    '.gemini/commands/**',
    '.gemini/skills/**',
    '.opencode/command/**',
    '.opencode/skills/**',
    '.opencode/package.json',
    'openspec/**',
    'CLAUDE.md',
    'CLAUDE.original.md',
    'AGENTS.md',
  ],
})
