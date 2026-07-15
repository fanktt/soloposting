# Spec: Command Palette

## Overview

A dropdown UI component that appears when the user types `/` at the start of the textarea, allowing keyboard-based selection and execution of commands.

## Requirements

### Functional Requirements

1. **Trigger Condition**
   - MUST appear when textarea text starts with `/`
   - MUST only trigger if text is single-line (no `\n` characters)
   - MUST NOT appear during post submission (`submitting = true`)
   - MUST NOT appear after successful post (`postSuccess = true`)

2. **Command Display**
   - MUST show filtered commands based on fuzzy search
   - MUST display full command name (e.g., `/visibility:public`)
   - MUST display label below name (e.g., "Public posts")
   - MUST NOT display icons
   - MUST highlight currently selected command

3. **Search & Filtering**
   - MUST support fuzzy matching against:
     - Command aliases (highest priority)
     - Command name (high priority)
     - Command label (medium priority)
   - MUST update results as user types
   - MUST show all commands when query is empty (just `/`)
   - MUST show empty state if no matches found

4. **Keyboard Navigation**
   - ↓ Arrow: Move selection down (wrap to top if at end)
   - ↑ Arrow: Move selection up (wrap to bottom if at start)
   - Enter: Execute selected command
   - Escape: Close palette without executing
   - MUST prevent default browser behavior for these keys

5. **Mouse Interaction**
   - Click on command item: Execute that command
   - Hover on command item: Update selection highlight

6. **Command Execution**
   - MUST execute the command's action function
   - MUST clear the command text from textarea
   - MUST show toast notification with command label
   - MUST close the palette
   - MUST return focus to textarea

7. **Closing Behavior**
   - MUST close when Escape is pressed
   - MUST close after command execution
   - MUST close when text no longer starts with `/`
   - MUST close when textarea is blurred (optional)

### Non-Functional Requirements

1. **Performance**
   - Fuzzy search MUST complete within 16ms for 50 commands
   - Opening animation MUST be smooth (no jank)

2. **Accessibility**
   - MUST use semantic ARIA roles (`listbox`, `option`)
   - MUST announce selected command to screen readers
   - MUST work entirely with keyboard (no mouse required)

3. **Visual Design**
   - MUST support both light and dark modes
   - MUST position below textarea start (or above if near viewport bottom)
   - MUST have subtle shadow/border for depth
   - MUST use smooth fade in/out transition (150ms)

4. **Browser Support**
   - MUST work in Chrome (latest)
   - MUST work in Firefox (latest)

## Data Model

### Command Interface
```typescript
interface Command {
  name: string              // Full command: "/visibility:public"
  aliases: string[]         // Short forms: ["vp", "pub", "public"]
  label: string             // Display label: "Public posts"
  execute: () => void       // Action to perform
}
```

### Component State
```typescript
// In PostView.vue
const showCommandPalette = ref(false)
const commandQuery = ref('')           // Text after "/" 
const selectedIndex = ref(0)           // 0-based index

const filteredCommands = computed(() => {
  if (!commandQuery.value) return COMMANDS
  return fuzzySearch(commandQuery.value, COMMANDS)
})
```

## UI Specification

### Layout
```
┌─────────────────────────────────────┐
│ /vp█                                │  ← textarea
├─────────────────────────────────────┤
│ ┌─────────────────────────────────┐ │
│ │ /visibility:public              │ │  ← selected
│ │ Public posts                    │ │
│ ├─────────────────────────────────┤ │
│ │ /visibility:private             │ │
│ │ Followers only                  │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### Styling
- **Position**: `absolute`, positioned relative to parent container
- **Max height**: 300px with scroll if needed
- **Background**: `var(--color-bg)` (theme-aware)
- **Border**: `1px solid var(--color-border)`
- **Shadow**: `0 2px 8px rgba(0,0,0,0.1)` in light mode
- **Selected item**: Background `var(--color-select-bg)`
- **Command name**: Font size 15px, color `var(--color-text)`
- **Label**: Font size 14px, color `var(--color-text-muted)`

## Behavior Scenarios

### Scenario 1: Basic Command Execution
```
Given: User is on PostView with empty textarea
When:  User types "/vf"
Then:  Command palette appears
  And: Shows "/visibility:followers" as top match
When:  User presses Enter
Then:  visibility is set to 'private'
  And: textarea is cleared
  And: Toast shows "✓ Followers only"
  And: Palette closes
  And: Focus returns to textarea
```

### Scenario 2: Fuzzy Search
```
Given: Command palette is open with query "/vp"
Then:  Top results include:
  - /visibility:public (alias "vp" exact match)
  - /visibility:private (name contains "v" and "p")
```

### Scenario 3: Navigation
```
Given: Command palette shows 3 results
  And: First item is selected (index 0)
When:  User presses ↓
Then:  Second item is selected (index 1)
When:  User presses ↓ twice
Then:  First item is selected again (wrapped)
```

### Scenario 4: Cancel
```
Given: Command palette is open
When:  User presses Escape
Then:  Palette closes
  And: Command text remains in textarea
  And: No action is executed
```

### Scenario 5: Empty Query
```
Given: Textarea contains only "/"
Then:  Command palette shows all 7 commands
  And: Commands are in registry order
```

## Edge Cases

1. **No Matches**: If query matches no commands, show empty state message
2. **Multi-line Text**: If user presses Enter (creating newline), close palette
3. **Rapid Typing**: Ensure search doesn't lag behind typing
4. **Palette Overflow**: If >10 commands, palette should scroll
5. **Viewport Boundary**: If near bottom, position palette above instead of below

## Integration Points

### With PostView
- Shares `text`, `visibility`, `quotePolicy` refs
- Uses `textareaRef` for positioning
- Integrates with existing keyboard handlers

### With Toast System
- Calls `showToastNotification(message)` after execution
- Toast appears for 2000ms then fades out

### With Focus Mode
- MUST work when focus mode is active
- MUST NOT be hidden by focus mode transitions

## Testing Requirements

### Unit Tests
- Fuzzy search returns correct matches
- Fuzzy search scores prioritize exact alias matches
- Selected index wraps correctly

### Component Tests
- CommandPalette renders all provided commands
- Click on command emits execute event
- Keyboard navigation updates selection

### Integration Tests
- Full flow from typing to execution works
- Toast appears after command execution
- Palette closes after execution
- Command text is cleared after execution

## Success Criteria

1. All 7 commands can be executed via slash command
2. Fuzzy search returns relevant results for common abbreviations
3. Keyboard navigation works smoothly without bugs
4. Works in both Chrome and Firefox
5. No visual glitches in light/dark mode
6. ESLint and TypeScript checks pass
