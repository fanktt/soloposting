const THEME_KEY = 'theme'

export type Theme = 'dark' | 'light'

function detectSystemTheme(): Theme {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark'
}

export async function getTheme(): Promise<Theme> {
  const result = await browser.storage.local.get(THEME_KEY) as { theme?: Theme }
  return result.theme ?? detectSystemTheme()
}

export async function setTheme(theme: Theme): Promise<void> {
  await browser.storage.local.set({ [THEME_KEY]: theme })
  applyTheme(theme)
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('light', theme === 'light')
}
