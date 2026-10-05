import { storage } from 'wxt/utils/storage'

export const mediaUploadsEnabledItem = storage.defineItem<boolean>('local:mediaUploadsEnabled', { fallback: false })
