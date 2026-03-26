import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, ref } from 'vue'
import { useFocusMode } from '../useFocusMode'

function createFocusMode(overrides: { focusModeEnabled?: boolean, text?: string } = {}) {
  const text = ref(overrides.text ?? '')
  const charsLeft = computed(() => 500 - text.value.length)
  const focusModeEnabled = ref(overrides.focusModeEnabled ?? false)
  const showOptions = ref(false)

  const fm = useFocusMode({ text, charsLeft, focusModeEnabled, showOptions })
  return { ...fm, text, charsLeft, focusModeEnabled, showOptions }
}

describe('useFocusMode', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('controls always visible when focus mode disabled', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: false })
      fm.handleTextareaFocus()
      fm.scheduleControls()
      expect(fm.showControls.value).toBe(true)
    })
    scope.stop()
  })

  it('controls visible when textarea not focused', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: true })
      expect(fm.showControls.value).toBe(true)
      fm.scheduleControls()
      expect(fm.showControls.value).toBe(true)
    })
    scope.stop()
  })

  it('controls hidden while typing in focus mode', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: true })
      fm.handleTextareaFocus()
      fm.scheduleControls(true)
      expect(fm.showControls.value).toBe(false)
    })
    scope.stop()
  })

  it('controls shown after idle timeout when content exists', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: true, text: 'hello' })
      fm.handleTextareaFocus()
      fm.scheduleControls(true)
      expect(fm.showControls.value).toBe(false)

      // After typing grace period, still waiting for idle
      vi.advanceTimersByTime(700)
      // After full idle period
      vi.advanceTimersByTime(10000)
      expect(fm.showControls.value).toBe(true)
    })
    scope.stop()
  })

  it('controls shown when over char limit after typing stops', () => {
    const scope = effectScope()
    scope.run(() => {
      const text = ref('x'.repeat(501))
      const charsLeft = computed(() => 500 - text.value.length)
      const focusModeEnabled = ref(true)
      const showOptions = ref(false)
      const fm = useFocusMode({ text, charsLeft, focusModeEnabled, showOptions })

      fm.handleTextareaFocus()
      // Simulate typing input
      fm.scheduleControls(true)
      expect(fm.showControls.value).toBe(false)
      // After typing grace ends, controls show because over limit
      vi.advanceTimersByTime(700)
      expect(fm.showControls.value).toBe(true)
    })
    scope.stop()
  })

  it('collapses showOptions when controls hide', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: true })
      fm.showOptions.value = true
      fm.handleTextareaFocus()
      fm.scheduleControls(true)
      // Controls hidden → showOptions should also be false
      expect(fm.showControls.value).toBe(false)
      expect(fm.showOptions.value).toBe(false)
    })
    scope.stop()
  })

  it('collapses showOptions on textarea focus', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: false })
      fm.showOptions.value = true
      fm.handleTextareaFocus()
      expect(fm.showOptions.value).toBe(false)
    })
    scope.stop()
  })

  it('shows controls on textarea blur', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: true, text: 'hello' })
      fm.handleTextareaFocus()
      fm.scheduleControls(true)
      expect(fm.showControls.value).toBe(false)

      fm.handleTextareaBlur()
      expect(fm.showControls.value).toBe(true)
    })
    scope.stop()
  })

  it('showBottomBar reflects focus mode and controls state', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: true })
      fm.handleTextareaFocus()
      fm.scheduleControls(true)
      expect(fm.showControls.value).toBe(false)
      expect(fm.showBottomBar.value).toBe(false)

      fm.handleTextareaBlur()
      expect(fm.showBottomBar.value).toBe(true)
    })
    scope.stop()
  })

  it('showBottomBar always true when focus mode disabled', () => {
    const scope = effectScope()
    scope.run(() => {
      const fm = createFocusMode({ focusModeEnabled: false })
      expect(fm.showBottomBar.value).toBe(true)
    })
    scope.stop()
  })
})
