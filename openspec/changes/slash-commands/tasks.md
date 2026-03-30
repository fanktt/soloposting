# Tasks: Slash Commands

## Phase 1: Core Infrastructure

### 1.1 Command Registry & Types
- [ ] Create `types/commands.ts` with `Command` interface
- [ ] Define command registry in `services/commandService.ts`
- [ ] Export 7 commands (4 visibility + 3 quote policy)
- [ ] Add unit tests for command structure

### 1.2 Fuzzy Search Logic
- [ ] Implement `fuzzySearch()` function in `services/commandService.ts`
- [ ] Match against: aliases (exact/partial), name (substring), label (substring)
- [ ] Score and sort results by relevance
- [ ] Add unit tests for various query inputs

## Phase 2: Command Palette Component

### 2.1 CommandPalette.vue Component
- [ ] Create `components/CommandPalette.vue`
- [ ] Define props: `commands`, `selectedIndex`
- [ ] Define emits: `execute`, `close`, `updateSelection`
- [ ] Render command list with name + label
- [ ] Style: positioning, dark mode, selection highlight
- [ ] Add component tests

### 2.2 CommandItem Rendering
- [ ] Display full command name (e.g., `/visibility:public`)
- [ ] Display label below (e.g., "Public posts")
- [ ] Highlight selected item
- [ ] Handle click event to execute command

## Phase 3: PostView Integration

### 3.1 State Management
- [ ] Add `showCommandPalette` ref
- [ ] Add `commandQuery` ref
- [ ] Add `selectedIndex` ref
- [ ] Add computed `filteredCommands` using fuzzy search

### 3.2 Detection Logic
- [ ] Watch `text` ref for "/" prefix
- [ ] Only show palette if single line (no `\n`)
- [ ] Don't show during post success or submission
- [ ] Update `commandQuery` (remove leading "/")
- [ ] Reset `selectedIndex` to 0 on query change

### 3.3 Keyboard Navigation
- [ ] Add keydown handler to textarea
- [ ] ↑ key: decrement `selectedIndex` (min 0)
- [ ] ↓ key: increment `selectedIndex` (max length-1)
- [ ] Enter key: execute selected command
- [ ] Esc key: close palette
- [ ] Prevent default for all command palette keys

### 3.4 Command Execution
- [ ] Create `executeCommand(cmd: Command)` function
- [ ] Call `cmd.execute()`
- [ ] Clear `text` value (remove command)
- [ ] Show toast notification with `cmd.label`
- [ ] Close command palette
- [ ] Focus back to textarea

## Phase 4: Quote Policy Enhancement

### 4.1 Quote Restore Logic
- [ ] Add `savedQuote` ref to store previous value
- [ ] Update existing visibility watcher
- [ ] On entering `private`: save current quote, force to `nobody`
- [ ] On leaving `private`: restore `savedQuote` value
- [ ] Add unit tests for restore scenarios

### 4.2 Edge Case Handling
- [ ] Test: `public(anyone) → private → public` restores `anyone`
- [ ] Test: `public(followers) → private → public` restores `followers`
- [ ] Test: `unlisted(anyone) → private → unlisted` restores `anyone`
- [ ] Test: multiple visibility changes preserve correct quote

## Phase 5: Toast Notification

### 5.1 Toast UI Component (if not exists)
- [ ] Create `components/Toast.vue` or add to PostView
- [ ] Props: `message`, `visible`
- [ ] Style: fixed position, fade in/out animation
- [ ] Auto-dismiss after 2000ms
- [ ] Dark mode support

### 5.2 Toast Integration
- [ ] Add `toastMessage` ref
- [ ] Add `showToast` ref
- [ ] Add `toastTimer` using `useTimer()`
- [ ] Create `showToastNotification(message: string)` helper
- [ ] Call from `executeCommand()`

## Phase 6: Polish & Accessibility

### 6.1 Styling
- [ ] Position palette below textarea (or above if near bottom)
- [ ] Add subtle shadow/border
- [ ] Smooth fade in/out transitions (150ms)
- [ ] Ensure dark mode compatibility
- [ ] Test in both Chrome and Firefox

### 6.2 Accessibility
- [ ] Add ARIA roles: `role="listbox"` to palette
- [ ] Add `role="option"` to each command item
- [ ] Add `aria-selected` to selected item
- [ ] Add `aria-label` describing command palette
- [ ] Test with keyboard-only navigation

### 6.3 Edge Cases
- [ ] Ensure palette closes when textarea loses focus
- [ ] Handle rapid typing (debounce if needed)
- [ ] Don't interfere with existing options dropdown
- [ ] Work correctly during focus mode
- [ ] Preserve draft autosave behavior

## Phase 7: Testing

### 7.1 Unit Tests
- [ ] Test `fuzzySearch()` with various queries
- [ ] Test quote restore logic (all scenarios)
- [ ] Test command execution updates refs correctly

### 7.2 Component Tests
- [ ] Test CommandPalette renders filtered commands
- [ ] Test keyboard navigation updates selection
- [ ] Test execute event emitted correctly
- [ ] Test close event emitted on Esc

### 7.3 Integration Tests
- [ ] Full flow: type `/vp` → Enter → visibility changed
- [ ] Toast appears and disappears
- [ ] Command text cleared after execution
- [ ] Focus returns to textarea
- [ ] Works with existing UI elements

### 7.4 Manual Testing
- [ ] Test all 7 commands individually
- [ ] Test fuzzy aliases (e.g., `/vp`, `/qa`)
- [ ] Test full command names
- [ ] Verify toast messages correct
- [ ] Test quote restore on visibility changes
- [ ] Test in Chrome and Firefox
- [ ] Test light and dark modes

## Phase 8: Documentation

### 8.1 Code Comments
- [ ] Document fuzzy search algorithm
- [ ] Document quote restore logic
- [ ] Add JSDoc to exported functions

### 8.2 User Documentation
- [ ] Update README with slash commands feature
- [ ] List available commands and aliases
- [ ] Add GIF/screenshot of command palette

## Phase 9: Cleanup

### 9.1 Code Review
- [ ] Check ESLint passes
- [ ] Run TypeScript compiler (`pnpm run compile`)
- [ ] Ensure no console.log left behind
- [ ] Remove dead code

### 9.2 Final Verification
- [ ] Run full test suite: `pnpm test`
- [ ] Run lint: `pnpm lint`
- [ ] Build for both browsers: `pnpm run build` and `pnpm run build:firefox`
- [ ] Manual smoke test in dev mode
