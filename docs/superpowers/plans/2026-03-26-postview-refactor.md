# PostView Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract tangled logic from PostView.vue into composables, fix timer bugs, and improve readability.

**Architecture:** Extract `useTimer()` utility and `useFocusMode()` composable. Break up monolithic `onMounted`. Fix untracked timer and magic number.

**Tech Stack:** Vue 3 Composition API, TypeScript, Vitest

---

### File Structure

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `composables/useTimer.ts` | Managed setTimeout with auto-cleanup on unmount |
| Create | `composables/__tests__/useTimer.test.ts` | Unit tests for useTimer |
| Create | `composables/useFocusMode.ts` | Focus mode state machine (controls visibility, typing detection, idle timer) |
| Create | `composables/__tests__/useFocusMode.test.ts` | Unit tests for useFocusMode |
| Modify | `entrypoints/sidepanel/views/PostView.vue` | Use composables, break up onMounted, fix bugs |

---

### Task 1: Create `useTimer` composable

**Files:**
- Create: `composables/useTimer.ts`
- Create: `composables/__tests__/useTimer.test.ts`

- [ ] **Step 1: Write tests for useTimer**

```ts
// Tests: set fires callback after delay, clear cancels, set replaces previous,
// re-set after fire works, onUnmounted auto-clears
```

- [ ] **Step 2: Run tests, verify they fail**

Run: `pnpm test -- composables/__tests__/useTimer.test.ts`

- [ ] **Step 3: Implement useTimer**

```ts
export function useTimer() {
  let handle: ReturnType<typeof setTimeout> | null = null
  function set(fn: () => void, ms: number) { ... }
  function clear() { ... }
  onScopeDispose(clear)
  return { set, clear }
}
```

- [ ] **Step 4: Run tests, verify they pass**

- [ ] **Step 5: Commit**

---

### Task 2: Create `useFocusMode` composable

**Files:**
- Create: `composables/useFocusMode.ts`
- Create: `composables/__tests__/useFocusMode.test.ts`

- [ ] **Step 1: Write tests for useFocusMode**

Key behaviors:
- Controls always visible when focus mode disabled
- Controls always visible when textarea not focused
- Controls hidden while typing, shown after idle timeout
- Controls shown when over char limit
- `showOptions` collapsed when controls hide
- `showOptions` collapsed on textarea focus
- Cleanup on unmount

- [ ] **Step 2: Run tests, verify they fail**

- [ ] **Step 3: Implement useFocusMode**

Extract from PostView: `showControls`, `isTextareaFocused`, `isTyping`, `isIdleReady`, timers, `updateControlsVisibility`, `scheduleControls`, `handleTextareaFocus`, `handleTextareaBlur`, watchers, `showBottomBar` computed.

Interface:
```ts
export function useFocusMode(opts: {
  text: Ref<string>
  charsLeft: ComputedRef<number>
  focusModeEnabled: Ref<boolean>
  showOptions: Ref<boolean>
}) => {
  showControls: Ref<boolean>
  showBottomBar: ComputedRef<boolean>
  scheduleControls: (markTyping?: boolean) => void
  handleTextareaFocus: () => void
  handleTextareaBlur: () => void
}
```

- [ ] **Step 4: Run tests, verify they pass**

- [ ] **Step 5: Commit**

---

### Task 3: Refactor PostView to use composables + fix bugs

**Files:**
- Modify: `entrypoints/sidepanel/views/PostView.vue`

- [ ] **Step 1: Replace focus mode logic with `useFocusMode` composable**

Remove ~80 lines of focus mode state/functions/watchers. Replace with composable call.

- [ ] **Step 2: Replace timer `let` variables with `useTimer`**

Replace `clearConfirmTimer`, `successTimer`, and the untracked `draftSaved` timer with `useTimer()` instances. This also fixes the `draftSaved` timer cleanup bug.

- [ ] **Step 3: Break up `onMounted`**

Extract into named functions: `loadAuth()`, `loadDraftAndOptions()`, `loadFeatureFlags()`.

- [ ] **Step 4: Minor fixes**

- Replace magic `5` with `MAX_DRAFTS` in `handleStorageChange`
- Simplify `hasComposeContent()` → move into composable (already done by Task 2)
- Move `StoredOptions` interface to module scope

- [ ] **Step 5: Run lint + type check + tests**

Run: `pnpm lint && pnpm run compile && pnpm test`

- [ ] **Step 6: Commit**
