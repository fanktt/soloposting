# Repository guidance

Solo Posting is a WXT + Vue 3 browser extension for posting Mastodon statuses from a browser side panel.

## Required defaults

- Use **pnpm** for dependency management; use `pnpm add` or `pnpm install`, never `npm install`.
- Keep every feature compatible with Chrome and Firefox. Prefer the cross-browser `browser.*` API and guard browser-specific APIs.

## Core commands

```bash
pnpm run compile       # TypeScript type check (vue-tsc, no emit)
pnpm run build         # Production Chrome build
pnpm run build:firefox # Production Firefox build
```

## Task-specific guidance

- [Development and architecture](docs/agent-guides/development.md)
- [TypeScript, Vue, and lint conventions](docs/agent-guides/code-conventions.md)
- [Testing and verification](docs/agent-guides/testing.md)
- [Cross-browser compatibility](docs/agent-guides/cross-browser.md)
- [Mastodon API and credential handling](docs/agent-guides/mastodon-api.md)

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues; use the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, and `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

This is a single-context repo. Read `CONTEXT.md` and relevant `docs/adr/` decisions. See `docs/agents/domain.md`.
