# Proposal: Slash Commands for Quick Settings

## Problem

Currently, changing visibility or quote policy requires:
1. Clicking the options toggle to expand the dropdown
2. Selecting from a `<select>` element
3. Closing the options (or leaving it open)

For users who frequently switch between different visibility levels (e.g., public posts vs followers-only), this mouse-based workflow interrupts the flow of composing.

## Solution

Add a **slash command system** to the post editor that allows keyboard-only configuration changes.

### How it Works

```
User types:  /vf
             ↓
Dropdown:    ┌───────────────────────────────────┐
             │ /visibility:followers             │
             │ Followers only                    │
             └───────────────────────────────────┘
             ↓ (press Enter)
Execute:     • visibility = 'private'
             • Show toast "✓ Followers only"
             • Clear command text
             • Focus back to textarea
```

### Supported Commands

**Visibility (4 commands)**
```
/visibility:public      [vp, pub, public]
/visibility:unlisted    [vu, unl, unlisted]
/visibility:followers   [vf, fol, followers]
/visibility:direct      [vd, dm, direct]
```

**Quote Policy (3 commands)**
```
/quote:anyone           [qa, quote-all]
/quote:followers        [qf, quote-followers]
/quote:nobody           [qn, quote-none]
```

**Total: 7 commands**

### Interaction Design

- **Trigger**: Type `/` at the start of textarea (single line only)
- **Search**: Fuzzy matching against command name, aliases, and labels
- **Navigation**: ↑↓ to select, Enter to execute, Esc to close
- **Feedback**: Toast notification after execution
- **No icons**: Keep UI minimal

### Example Flow

```
Scenario: Posting to followers only

1. User types "/vf" in empty textarea
2. Command palette appears, showing:
   /visibility:followers
   Followers only
3. User presses Enter
4. Toast shows "✓ Followers only"
5. Command text cleared, ready to type post content
```

## Benefits

- **Faster workflow**: No mouse needed for common settings changes
- **Power user friendly**: Short aliases (e.g., `/vp`) for frequent use
- **Discoverable**: Full command names visible in dropdown
- **Familiar pattern**: Similar to Slack/Discord/Notion
- **Non-intrusive**: Doesn't change existing options UI

## Scope

### In Scope
- Command palette UI component
- Fuzzy search for commands
- Keyboard navigation (↑↓ Enter Esc)
- Toast notifications
- 7 commands for visibility and quote policy
- Enhanced quote policy restore logic

### Out of Scope
- Language commands (not frequently changed)
- Action commands like `/save` or `/clear`
- Icons in command palette
- Integration with Tiptap (to be done separately)

## User Impact

- **Casual users**: Can continue using existing options dropdown
- **Frequent posters**: Can adopt slash commands for speed
- **No breaking changes**: Purely additive feature

## Technical Considerations

- Implement as new `CommandPalette.vue` component
- Can reuse existing toast notification system (if exists) or add simple one
- Consider using lightweight fuzzy search (fuse.js or custom)
- Keep textarea unchanged (preserves compatibility with future Tiptap migration)

## Related Work

This change is designed to work independently of the planned **Rich Text Editor (Tiptap)** migration. When Tiptap is integrated later, the slash command system can leverage Tiptap's built-in slash command extensions.
