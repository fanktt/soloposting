# Cross-browser compatibility

All features must work in both Chrome and Firefox.

- `browser.sidePanel` is Chrome-only. Use optional chaining such as `browser.sidePanel?.` and handle Firefox with `browser.sidebarAction` where needed.
- The `sidePanel` permission is Chrome-only. In `wxt.config.ts`, the `manifest` function includes it only for non-Firefox builds.
- Firefox needs a stable extension ID in `browser_specific_settings.gecko.id` so `browser.identity.launchWebAuthFlow` produces a consistent OAuth redirect URL.
- WXT converts the `sidepanel` entrypoint to `sidebar_action` for Firefox; do not create a second Firefox-only side-panel entrypoint.
- Avoid unguarded Chrome-specific APIs. Prefer the cross-browser `browser.*` polyfill over `chrome.*`.
