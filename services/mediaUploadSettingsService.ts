const STORAGE_KEY = 'mediaUploadsEnabled'

export async function getMediaUploadsEnabled(): Promise<boolean> {
  const result = await browser.storage.local.get(STORAGE_KEY) as Record<string, boolean | undefined>
  return result[STORAGE_KEY] === true
}

export async function setMediaUploadsEnabled(enabled: boolean): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEY]: enabled })
}
