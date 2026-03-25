# UX TODO

Remaining items from the 2026-03-25 UX review.

## Important

- **Long instance URL overflow** — `.instance-label` in PostView bottom bar needs `text-overflow: ellipsis` to handle long domain names.
- **Post error persists until next submit** — `postError` should clear when the user starts typing, not only on next submit.
- **Options hint text cryptic** — `Public · Anyone · en` lacks context for new users. Consider labels like `Quotes: Anyone` or `Lang: en`.
- **Draft "Replace?" lacks explanation** — No indication to the user that existing compose text triggered the confirmation.
- **Settings missing Back button** — Inconsistent with ConnectView and DraftView; users must scroll to "Start Solo" to return.
- **Focus mode hides controls on empty textarea** — Controls should remain visible when textarea is empty, since there is nothing to be distracted from.
- **No "View post" link after posting** — The API returns a `url` field; show it in the success toast. Also consider extending toast from 2s to 3-4s.
- **No feedback when draft limit reached** — Save button disables at 5/5 without explaining why.

## Minor

- **Tagline translation** — "Alone together." may not resonate with non-English speakers.
- **Monospace URL input** — Bare `monospace` font-family may render poorly on some systems (e.g. Courier New on Windows).
- **Redundant aria-label on Authorize** — Button text already says "Authorize"; the explicit `aria-label` is unnecessary.
- **Draft card scan order** — Timestamp above preview; content-first may be more scannable.
- **Draft preview first-line only** — URL-first drafts show unhelpful preview. Consider multi-line preview.
- **Bottom bar button contrast** — 15% opacity text may fail WCAG AA in light mode.
- **Focus mode fade-out tab order** — Hidden elements during opacity transition may still receive keyboard focus.
- **No "System/Auto" theme option** — Could follow OS preference dynamically.
- **Insert page link discoverability** — Context menu feature has no in-UI indication it exists.
