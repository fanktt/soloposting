import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { applyTheme, getTheme, setTheme } from '../themeService'

const mediaAddListener = vi.fn()
const mediaRemoveListener = vi.fn()
let systemPrefersLight = false
let systemThemeListener: ((event: { matches: boolean }) => void) | undefined

describe('themeService', () => {
  beforeEach(() => {
    applyTheme('dark')
    document.documentElement.classList.remove('light')
    mediaAddListener.mockReset()
    mediaRemoveListener.mockReset()
    systemPrefersLight = false
    systemThemeListener = undefined

    fakeBrowser.reset()
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: systemPrefersLight,
      addEventListener: (_event: string, listener: (event: { matches: boolean }) => void) => {
        systemThemeListener = listener
        mediaAddListener()
      },
      removeEventListener: mediaRemoveListener,
    })))
  })

  afterEach(() => {
    applyTheme('dark')
    vi.unstubAllGlobals()
  })

  it('defaults to system when no preference is stored', async () => {
    await expect(getTheme()).resolves.toBe('system')
  })

  it('keeps an explicitly stored theme', async () => {
    await fakeBrowser.storage.local.set({ theme: 'light' })

    await expect(getTheme()).resolves.toBe('light')
  })

  it('stores and applies an explicit theme', async () => {
    await setTheme('light')

    expect(await fakeBrowser.storage.local.get('theme')).toEqual({ theme: 'light' })
    expect(document.documentElement.classList.contains('light')).toBe(true)
  })

  it('follows system theme changes in system mode', () => {
    systemPrefersLight = true

    applyTheme('system')
    expect(document.documentElement.classList.contains('light')).toBe(true)

    systemThemeListener?.({ matches: false })
    expect(document.documentElement.classList.contains('light')).toBe(false)
  })

  it('removes the system listener when selecting an explicit theme', () => {
    applyTheme('system')
    applyTheme('dark')

    expect(mediaRemoveListener).toHaveBeenCalledTimes(1)
  })
})
