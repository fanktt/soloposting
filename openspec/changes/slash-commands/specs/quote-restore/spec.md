# Spec: Quote Policy Auto-Restore

## Overview

Enhance the existing visibility/quote policy linkage to remember and restore the quote policy when switching away from and back from followers-only visibility.

## Current Behavior

```
visibility: public      →  private     →  public
quote:      anyone      →  nobody      →  nobody  (stays nobody)
            ↑              ↑ forced       ↑ not restored
```

**Problem**: After temporarily switching to followers-only, the user's original quote preference is lost.

## Desired Behavior

```
visibility: public      →  private     →  public
quote:      anyone      →  nobody      →  anyone  (restored)
            ↑ save         ↑ force        ↑ restore
```

## Requirements

### Functional Requirements

1. **Save Before Force**
   - WHEN visibility changes FROM any value TO `private`
   - THEN save current `quotePolicy` value
   - AND force `quotePolicy` to `nobody`

2. **Restore on Exit**
   - WHEN visibility changes FROM `private` TO any other value
   - THEN restore `quotePolicy` to saved value

3. **Persistence Across Multiple Changes**
   ```
   Scenario: User switches visibility multiple times
   
   public(anyone) → unlisted(anyone) → private(nobody) → public(anyone)
                                         ↑ save: anyone     ↑ restore: anyone
   ```

4. **No Restore If Already Nobody**
   ```
   Scenario: User manually set quote to nobody before switching
   
   public(nobody) → private(nobody) → public(nobody)
      ↑ save: nobody                    ↑ restore: nobody (unchanged)
   ```

5. **Backward Compatibility**
   - Existing visibility watcher logic MUST remain functional
   - Force quote to `nobody` when entering `private` (unchanged)

### Non-Functional Requirements

1. **State Management**
   - Use a single ref to store the saved quote value
   - Initialize to `'anyone'` as default

2. **Reactivity**
   - Updates MUST be synchronous (no race conditions)
   - Watch visibility changes, not user actions

## Data Model

```typescript
const savedQuote = ref<'anyone' | 'followers' | 'nobody'>('anyone')
```

## Implementation

### Enhanced Visibility Watcher

```typescript
watch(visibility, (newVal, oldVal) => {
  const enteringPrivate = newVal === 'private' && oldVal !== 'private'
  const leavingPrivate = oldVal === 'private' && newVal !== 'private'
  
  if (enteringPrivate) {
    // Save current quote before forcing to nobody
    savedQuote.value = quotePolicy.value
    quotePolicy.value = 'nobody'
  }
  
  if (leavingPrivate) {
    // Restore saved quote
    quotePolicy.value = savedQuote.value
  }
})
```

**Note**: This replaces the current single-line watcher:
```typescript
// OLD (to be replaced)
watch(visibility, (val) => {
  if (val === 'private')
    quotePolicy.value = 'nobody'
})
```

## Behavior Scenarios

### Scenario 1: Basic Restore
```
Given: visibility = 'public', quote = 'anyone'
When:  visibility changes to 'private'
Then:  savedQuote = 'anyone'
  And: quote = 'nobody'
When:  visibility changes to 'public'
Then:  quote = 'anyone' (restored)
```

### Scenario 2: Restore Followers Quote
```
Given: visibility = 'public', quote = 'followers'
When:  visibility changes to 'private'
Then:  savedQuote = 'followers'
  And: quote = 'nobody'
When:  visibility changes to 'unlisted'
Then:  quote = 'followers' (restored)
```

### Scenario 3: Multiple Visibility Changes
```
Given: visibility = 'public', quote = 'anyone'
When:  visibility → 'unlisted'
Then:  quote = 'anyone' (unchanged)
When:  visibility → 'private'
Then:  savedQuote = 'anyone', quote = 'nobody'
When:  visibility → 'direct'
Then:  quote = 'anyone' (restored)
```

### Scenario 4: Already Nobody
```
Given: visibility = 'public', quote = 'nobody'
When:  visibility changes to 'private'
Then:  savedQuote = 'nobody'
  And: quote = 'nobody'
When:  visibility changes to 'public'
Then:  quote = 'nobody' (restored to nobody)
```

### Scenario 5: Entering Private Twice
```
Given: visibility = 'public', quote = 'anyone'
When:  visibility → 'private'
Then:  savedQuote = 'anyone', quote = 'nobody'
When:  visibility → 'unlisted'
Then:  quote = 'anyone' (restored)
When:  visibility → 'private'
Then:  savedQuote = 'anyone', quote = 'nobody' (overwrites saved)
When:  visibility → 'public'
Then:  quote = 'anyone' (restored from most recent save)
```

## Edge Cases

1. **Direct to Private**
   - `direct` visibility also forces `quote = 'nobody'`
   - Switching to `private` from `direct` should still save current quote
   - Result: `savedQuote = 'nobody'`, which is correct

2. **Persistence Across Sessions**
   - `savedQuote` is NOT persisted to storage
   - Reloading the page resets to default (`'anyone'`)
   - This is acceptable (matches current behavior)

3. **Manual Quote Change While in Private**
   ```
   Given: visibility = 'private', quote = 'nobody' (disabled select)
   When:  User somehow changes quote (e.g., via slash command)
   Then:  Quote select is disabled, so this shouldn't happen
   ```
   - Since quote select is `:disabled="visibility === 'private'"`, this is not a concern

## Testing Requirements

### Unit Tests

```typescript
describe('Quote Policy Restore', () => {
  it('saves quote when entering private', () => {
    visibility.value = 'public'
    quotePolicy.value = 'anyone'
    
    visibility.value = 'private'
    
    expect(savedQuote.value).toBe('anyone')
    expect(quotePolicy.value).toBe('nobody')
  })
  
  it('restores quote when leaving private', () => {
    visibility.value = 'public'
    quotePolicy.value = 'followers'
    visibility.value = 'private'
    
    visibility.value = 'unlisted'
    
    expect(quotePolicy.value).toBe('followers')
  })
  
  it('handles multiple transitions', () => {
    visibility.value = 'public'
    quotePolicy.value = 'anyone'
    
    visibility.value = 'unlisted'
    visibility.value = 'private'
    visibility.value = 'public'
    
    expect(quotePolicy.value).toBe('anyone')
  })
  
  it('preserves nobody if that was the original', () => {
    visibility.value = 'public'
    quotePolicy.value = 'nobody'
    
    visibility.value = 'private'
    visibility.value = 'public'
    
    expect(quotePolicy.value).toBe('nobody')
  })
})
```

### Integration Tests

- Manually change visibility via options dropdown, verify quote restores
- Use slash commands to change visibility, verify quote restores
- Mix slash commands and dropdown, verify consistent behavior

## Success Criteria

1. Quote policy is restored correctly in all scenarios
2. No breaking changes to existing quote/visibility logic
3. Unit tests pass for all edge cases
4. Manual testing confirms expected UX behavior
