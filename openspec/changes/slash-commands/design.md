# Design: Slash Commands

## Architecture

```
PostView.vue
  ├─ <textarea ref="textareaRef">
  │    └─ watch text for "/" prefix
  │
  └─ <CommandPalette
       v-if="showCommandPalette"
       :query="commandQuery"
       :commands="filteredCommands"
       :selectedIndex="selectedIndex"
       @execute="handleCommandExecute"
       @close="showCommandPalette = false"
     />
```

## Data Structures

### Command Interface

```typescript
interface Command {
  name: string              // Full command name: "/visibility:public"
  aliases: string[]         // Short aliases: ["vp", "pub", "public"]
  label: string             // Display label: "Public posts"
  execute: () => void       // Action to perform
}
```

### Command Registry

```typescript
const COMMANDS: Command[] = [
  // Visibility
  {
    name: '/visibility:public',
    aliases: ['vp', 'pub', 'public'],
    label: 'Public posts',
    execute: () => visibility.value = 'public'
  },
  {
    name: '/visibility:unlisted',
    aliases: ['vu', 'unl', 'unlisted'],
    label: 'Unlisted posts',
    execute: () => visibility.value = 'unlisted'
  },
  {
    name: '/visibility:followers',
    aliases: ['vf', 'fol', 'followers'],
    label: 'Followers only',
    execute: () => visibility.value = 'private'  // API uses 'private'
  },
  {
    name: '/visibility:direct',
    aliases: ['vd', 'dm', 'direct'],
    label: 'Direct message',
    execute: () => visibility.value = 'direct'
  },
  
  // Quote Policy
  {
    name: '/quote:anyone',
    aliases: ['qa', 'quote-all'],
    label: 'Anyone can quote',
    execute: () => quotePolicy.value = 'anyone'
  },
  {
    name: '/quote:followers',
    aliases: ['qf', 'quote-followers'],
    label: 'Followers can quote',
    execute: () => quotePolicy.value = 'followers'
  },
  {
    name: '/quote:nobody',
    aliases: ['qn', 'quote-none'],
    label: 'Nobody can quote',
    execute: () => quotePolicy.value = 'nobody'
  },
]
```

## State Management

### PostView.vue State

```typescript
// Command palette state
const showCommandPalette = ref(false)
const commandQuery = ref('')
const selectedIndex = ref(0)

// Toast notification state
const toastMessage = ref('')
const showToast = ref(false)

// Quote policy restore state
const savedQuote = ref<'anyone' | 'followers' | 'nobody'>('anyone')
```

### Computed Properties

```typescript
const filteredCommands = computed(() => {
  if (!commandQuery.value) return COMMANDS
  return fuzzySearch(commandQuery.value, COMMANDS)
})
```

## Component Design

### CommandPalette.vue

**Props:**
```typescript
interface Props {
  commands: Command[]
  selectedIndex: number
}
```

**Emits:**
```typescript
{
  execute: [command: Command]
  close: []
  updateSelection: [index: number]
}
```

**Template Structure:**
```vue
<div class="command-palette">
  <div 
    v-for="(cmd, idx) in commands" 
    :key="cmd.name"
    class="command-item"
    :class="{ selected: idx === selectedIndex }"
    @click="$emit('execute', cmd)"
  >
    <div class="command-name">{{ cmd.name }}</div>
    <div class="command-label">{{ cmd.label }}</div>
  </div>
</div>
```

**Styling:**
- Positioned absolute below textarea cursor
- Max height with scroll
- Subtle shadow/border
- Selected item highlighted
- Dark mode compatible

## Logic Flow

### 1. Detection

```typescript
watch(text, (val) => {
  // Only trigger if:
  // - Starts with "/"
  // - Single line (no newlines)
  // - Not posting/disabled
  if (val.startsWith('/') && !val.includes('\n') && !postSuccess.value) {
    showCommandPalette.value = true
    commandQuery.value = val.slice(1)  // Remove leading "/"
    selectedIndex.value = 0
  } else {
    showCommandPalette.value = false
  }
})
```

### 2. Fuzzy Search

```typescript
function fuzzySearch(query: string, commands: Command[]): Command[] {
  const lowerQuery = query.toLowerCase()
  
  return commands
    .map(cmd => {
      let score = 0
      
      // Exact alias match (highest priority)
      if (cmd.aliases.some(a => a === lowerQuery)) {
        score = 1000
      }
      // Partial alias match
      else if (cmd.aliases.some(a => a.includes(lowerQuery))) {
        score = 100
      }
      // Command name contains query
      else if (cmd.name.toLowerCase().includes(lowerQuery)) {
        score = 50
      }
      // Label contains query
      else if (cmd.label.toLowerCase().includes(lowerQuery)) {
        score = 25
      }
      
      return { cmd, score }
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ cmd }) => cmd)
}
```

### 3. Keyboard Navigation

```typescript
function handleKeydown(e: KeyboardEvent) {
  if (!showCommandPalette.value) return
  
  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      selectedIndex.value = Math.min(
        selectedIndex.value + 1,
        filteredCommands.value.length - 1
      )
      break
      
    case 'ArrowUp':
      e.preventDefault()
      selectedIndex.value = Math.max(0, selectedIndex.value - 1)
      break
      
    case 'Enter':
      e.preventDefault()
      if (filteredCommands.value[selectedIndex.value]) {
        executeCommand(filteredCommands.value[selectedIndex.value])
      }
      break
      
    case 'Escape':
      e.preventDefault()
      showCommandPalette.value = false
      break
  }
}
```

### 4. Command Execution

```typescript
function executeCommand(cmd: Command) {
  // Execute the command's action
  cmd.execute()
  
  // Clear the command text
  text.value = ''
  
  // Show success feedback
  showToastNotification(`✓ ${cmd.label}`)
  
  // Close palette
  showCommandPalette.value = false
  
  // Return focus to textarea
  nextTick(() => textareaRef.value?.focus())
}
```

### 5. Toast Notification

```typescript
const toastTimer = useTimer()

function showToastNotification(message: string) {
  toastMessage.value = message
  showToast.value = true
  
  toastTimer.set(() => {
    showToast.value = false
  }, 2000)
}
```

## Enhanced Quote Policy Logic

### Current Behavior
```
visibility: public → private → public
quote:      anyone → nobody  → nobody  (stays nobody)
```

### New Behavior (with restore)
```
visibility: public → private → public
quote:      anyone → nobody  → anyone  (restored)
```

### Implementation

```typescript
const savedQuote = ref<'anyone' | 'followers' | 'nobody'>('anyone')

watch(visibility, (newVal, oldVal) => {
  const enteringPrivate = newVal === 'private' && oldVal !== 'private'
  const leavingPrivate = oldVal === 'private' && newVal !== 'private'
  
  if (enteringPrivate) {
    // Save current quote policy before forcing to 'nobody'
    savedQuote.value = quotePolicy.value
    quotePolicy.value = 'nobody'
  }
  
  if (leavingPrivate) {
    // Restore previous quote policy
    quotePolicy.value = savedQuote.value
  }
})
```

**Edge Cases:**
```
public(anyone) → private(nobody) → public(anyone)        ✓
public(followers) → private(nobody) → public(followers)  ✓
unlisted(anyone) → private(nobody) → unlisted(anyone)    ✓
direct(nobody) → private(nobody) → direct(nobody)        ✓ (no change)
```

## Styling Considerations

### CommandPalette Position
- Absolute positioning relative to textarea
- Default: appear below textarea start
- If near bottom of viewport: appear above

### Dark Mode
- Use CSS variables for colors
- Inherit from existing theme system
- Test in both light/dark modes

### Animations
- Fade in/out for palette (150ms)
- Fade in/out for toast (200ms)
- Smooth selection highlight transition

## Accessibility

- **ARIA roles**: `role="listbox"`, `role="option"`
- **ARIA labels**: Describe selected command
- **Keyboard only**: Entire flow works without mouse
- **Screen reader**: Announce command execution result

## Testing Strategy

### Unit Tests
- `fuzzySearch()` function with various queries
- `executeCommand()` state changes
- Quote policy restore logic

### Component Tests
- CommandPalette renders correct items
- Keyboard navigation updates selection
- Execute event emitted on Enter

### Integration Tests
- Full flow: type `/vf` → navigate → execute
- Toast appears and disappears
- Focus management
- Works during focus mode

### Manual Testing
- Test all 7 commands
- Test with existing options dropdown
- Test persistence after command execution
- Cross-browser (Chrome, Firefox)
