# TypeScript, Vue, and lint conventions

## TypeScript and Vue

- The `@/` path alias resolves to the project root through `.wxt/tsconfig.json`.
- Keep framework-free business logic in `services/`; use composables for reusable Vue behavior and components for shared UI.

## ESLint

The project uses [`@antfu/eslint-config`](https://github.com/antfu/eslint-config) with Vue and formatter support. Run `pnpm run lint` for the repository lint check.

Follow these repository-specific rules:

- Declare regular expressions at module scope to satisfy `e18e/prefer-static-regex`; do not create them inline inside functions.
- Use a multi-line arrow-function body when it contains multiple statements, as required by `style/max-statements-per-line`.
- `docs/` is excluded from linting because some markdown plan files contain JSON code blocks that the parser cannot handle.
