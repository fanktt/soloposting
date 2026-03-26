import { onScopeDispose } from 'vue'

export function useTimer() {
  let handle: ReturnType<typeof setTimeout> | null = null

  function set(fn: () => void, ms: number) {
    clear()
    handle = setTimeout(() => {
      handle = null
      fn()
    }, ms)
  }

  function clear() {
    if (handle !== null) {
      clearTimeout(handle)
      handle = null
    }
  }

  onScopeDispose(clear)

  return { set, clear }
}
