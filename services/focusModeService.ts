const FOCUS_MODE_ENABLED_KEY = 'focusModeEnabled'

export async function getFocusModeEnabled(): Promise<boolean> {
  const result = await browser.storage.local.get(FOCUS_MODE_ENABLED_KEY) as { focusModeEnabled?: boolean }
  return result.focusModeEnabled ?? false
}

export async function setFocusModeEnabled(enabled: boolean): Promise<void> {
  await browser.storage.local.set({ [FOCUS_MODE_ENABLED_KEY]: enabled })
}
