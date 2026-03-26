import type { ComputedRef, Ref } from 'vue'
import { computed, ref, watch } from 'vue'
import { useTimer } from './useTimer'

const CONTROLS_IDLE_MS = 10000
const TYPING_GRACE_MS = 700

export function useFocusMode(opts: {
  text: Ref<string>
  charsLeft: ComputedRef<number>
  focusModeEnabled: Ref<boolean>
  showOptions: Ref<boolean>
}) {
  const { text, charsLeft, focusModeEnabled, showOptions } = opts

  const showControls = ref(true)
  const isTextareaFocused = ref(false)
  const isTyping = ref(false)
  const isIdleReady = ref(false)

  const idleTimer = useTimer()
  const typingTimer = useTimer()

  const showBottomBar = computed(() => !focusModeEnabled.value || showControls.value)

  function updateControlsVisibility() {
    if (!focusModeEnabled.value) {
      showControls.value = true
      return
    }
    if (!isTextareaFocused.value) {
      showControls.value = true
      return
    }

    const hasContent = Boolean(text.value)
    const shouldShowByOverflow = charsLeft.value < 0
    const shouldShowByIdle = isIdleReady.value

    showControls.value = !isTyping.value
      && (shouldShowByOverflow || (hasContent && shouldShowByIdle))
  }

  function scheduleControls(markTyping = true) {
    idleTimer.clear()
    typingTimer.clear()

    if (!focusModeEnabled.value) {
      isTyping.value = false
      isIdleReady.value = true
      showControls.value = true
      return
    }

    if (!isTextareaFocused.value) {
      isTyping.value = false
      isIdleReady.value = false
      showControls.value = true
      return
    }

    isTyping.value = markTyping
    isIdleReady.value = false
    showControls.value = false

    if (markTyping) {
      typingTimer.set(() => {
        isTyping.value = false
        updateControlsVisibility()
      }, TYPING_GRACE_MS)
    }

    idleTimer.set(() => {
      isIdleReady.value = true
      updateControlsVisibility()
    }, CONTROLS_IDLE_MS)
  }

  function handleTextareaFocus() {
    isTextareaFocused.value = true
    showOptions.value = false
    scheduleControls(false)
  }

  function handleTextareaBlur() {
    isTextareaFocused.value = false
    idleTimer.clear()
    typingTimer.clear()
    isTyping.value = false
    isIdleReady.value = false
    showControls.value = true
  }

  watch(showControls, (visible) => {
    if (!visible)
      showOptions.value = false
  })

  watch(focusModeEnabled, () => {
    scheduleControls(false)
  })

  return {
    showControls,
    showBottomBar,
    scheduleControls,
    handleTextareaFocus,
    handleTextareaBlur,
  }
}
