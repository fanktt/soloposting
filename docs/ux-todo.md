# UX TODO

Remaining items from the 2026-03-25 UX review.

## Important

- ~~**Long instance URL overflow**~~ — Done: `.instance-label` uses `text-overflow: ellipsis` (v1.3.0).
- ~~**Post error persists until next submit**~~ — Done: `postError` clears when the user types (v1.3.0).
- ~~**Settings missing Back button**~~ — Done: Back button added above Account (v1.3.0).
- ~~**No "View post" link after posting**~~ — Done: success toast shows a "View post" link to the created status; toast extended to 4s (v1.3.0).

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
