# UX TODO

Remaining items from the 2026-03-25 UX review.

## Important

- **Long instance URL overflow** — `.instance-label` in PostView bottom bar needs `text-overflow: ellipsis` to handle long domain names.
- **Post error persists until next submit** — `postError` should clear when the user starts typing, not only on next submit.
- **Settings missing Back button** — Users must scroll to "Start Solo" to return.
- **No "View post" link after posting** — The API returns a `url` field; show it in the success toast. Also consider extending toast from 2s to 3-4s.

## Minor

- **Tagline translation** — "Alone together." may not resonate with non-English speakers.
- **Monospace URL input** — Bare `monospace` font-family may render poorly on some systems (e.g. Courier New on Windows).
- **Redundant aria-label on Authorize** — Button text already says "Authorize"; the explicit `aria-label` is unnecessary.
- **Bottom bar button contrast** — 15% opacity text may fail WCAG AA in light mode.
- **Insert page link discoverability** — Context menu feature has no in-UI indication it exists.

## Done / obsolete (kept for history)

- ~~Options hint text cryptic~~ — hint removed in v1.2.0 (icon-only options toggle).
- ~~Focus mode hides controls / fade tab order~~ — Focus mode removed in v1.2.0.
- ~~No "System/Auto" theme option~~ — System theme added in v1.2.0.
- ~~Draft-related UX items~~ — Drafts removed in v1.1.2.
