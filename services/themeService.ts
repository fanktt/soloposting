const THEME_KEY = 'theme'
const SYSTEM_THEME_QUERY = '(prefers-color-scheme: light)'

export type Theme = 'system' | 'dark' | 'light'
type ResolvedTheme = Exclude<Theme, 'system'>

let systemThemeMedia: MediaQueryList | null = null

function detectSystemTheme(): ResolvedTheme {
  return typeof window !== 'undefined'
    && window.matchMedia(SYSTEM_THEME_QUERY).matches
    ? 'light'
    : 'dark'
}

function applyResolvedTheme(theme: ResolvedTheme): void {
  document.documentElement.classList.toggle('light', theme === 'light')
}

function handleSystemThemeChange(event: MediaQueryListEvent): void {
  applyResolvedTheme(event.matches ? 'light' : 'dark')
}

function removeSystemThemeListener(): void {
  systemThemeMedia?.removeEventListener('change', handleSystemThemeChange)
  systemThemeMedia = null
}

export async function getTheme(): Promise<Theme> {
  const result = await browser.storage.local.get(THEME_KEY) as { theme?: Theme }
  return result.theme ?? 'system'
}

export async function setTheme(theme: Theme): Promise<void> {
  await browser.storage.local.set({ [THEME_KEY]: theme })
  applyTheme(theme)
}

export function applyTheme(theme: Theme): void {
  removeSystemThemeListener()

  if (theme !== 'system') {
    applyResolvedTheme(theme)
    return
  }

  applyResolvedTheme(detectSystemTheme())
  systemThemeMedia = window.matchMedia(SYSTEM_THEME_QUERY)
  systemThemeMedia.addEventListener('change', handleSystemThemeChange)
}
