import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useTimer } from '../useTimer'

describe('useTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('fires callback after delay', () => {
    const scope = effectScope()
    const fn = vi.fn()

    scope.run(() => {
      const timer = useTimer()
      timer.set(fn, 100)
    })

    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)
    expect(fn).toHaveBeenCalledOnce()

    scope.stop()
  })

  it('clear cancels pending callback', () => {
    const scope = effectScope()
    const fn = vi.fn()

    scope.run(() => {
      const timer = useTimer()
      timer.set(fn, 100)
      timer.clear()
    })

    vi.advanceTimersByTime(200)
    expect(fn).not.toHaveBeenCalled()

    scope.stop()
  })

  it('set replaces previous timer', () => {
    const scope = effectScope()
    const fn1 = vi.fn()
    const fn2 = vi.fn()

    scope.run(() => {
      const timer = useTimer()
      timer.set(fn1, 100)
      timer.set(fn2, 100)
    })

    vi.advanceTimersByTime(100)
    expect(fn1).not.toHaveBeenCalled()
    expect(fn2).toHaveBeenCalledOnce()

    scope.stop()
  })

  it('can set again after fire', () => {
    const scope = effectScope()
    const fn = vi.fn()

    scope.run(() => {
      const timer = useTimer()
      timer.set(fn, 50)
      vi.advanceTimersByTime(50)
      expect(fn).toHaveBeenCalledOnce()

      timer.set(fn, 50)
      vi.advanceTimersByTime(50)
      expect(fn).toHaveBeenCalledTimes(2)
    })

    scope.stop()
  })

  it('auto-clears on scope dispose', () => {
    const scope = effectScope()
    const fn = vi.fn()

    scope.run(() => {
      const timer = useTimer()
      timer.set(fn, 100)
    })

    scope.stop()
    vi.advanceTimersByTime(200)
    expect(fn).not.toHaveBeenCalled()
  })
})
