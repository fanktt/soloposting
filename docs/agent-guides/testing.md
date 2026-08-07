# Testing and verification

- Tests are colocated in `__tests__/` directories next to the code they cover.
- Run `pnpm test` to execute the Vitest suite.
- Browser-extension APIs are verified manually; unit tests should stay isolated from unavailable browser runtime behavior.
- Run `pnpm run lint` before merging.
- Run `pnpm run compile` after TypeScript or Vue changes, and build the target browser when changing WXT configuration or entrypoints.
