import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, getTheme, setTheme } from '../themeService'

const storageGet = vi.fn()
const storageSet = vi.fn()
const mediaAddListener = vi.fn()
const mediaRemoveListener = vi.fn()
let systemPrefersLight = false
let systemThemeListener: ((event: { matches: boolean }) => void) | undefined

describe('themeService', () => {
  beforeEach(() => {
    applyTheme('dark')
    document.documentElement.classList.remove('light')
    storageGet.mockReset()
    storageSet.mockReset()
    mediaAddListener.mockReset()
    mediaRemoveListener.mockReset()
    systemPrefersLight = false
    systemThemeListener = undefined

    vi.stubGlobal('browser', {
      storage: {
        local: {
          get: storageGet,
          set: storageSet,
        },
      },
    })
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
    storageGet.mockResolvedValue({})

    await expect(getTheme()).resolves.toBe('system')
  })

  it('keeps an explicitly stored theme', async () => {
    storageGet.mockResolvedValue({ theme: 'light' })

    await expect(getTheme()).resolves.toBe('light')
  })

  it('stores and applies an explicit theme', async () => {
    storageSet.mockResolvedValue(undefined)

    await setTheme('light')

    expect(storageSet).toHaveBeenCalledWith({ theme: 'light' })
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
