import type { ComputedRef, Ref } from 'vue'
import type { MediaAuth } from '@/services/mediaService'
import type { InstanceLimits } from '@/services/postingService'
import { computed, ref } from 'vue'
import { updateMediaDescription, uploadMedia, validateImageFile } from '@/services/mediaService'

export const MAX_ATTACHMENTS = 4

export type AttachmentStatus = 'pending' | 'uploading' | 'uploaded' | 'error'

export interface Attachment {
  localId: number
  file: File
  previewUrl: string
  status: AttachmentStatus
  mediaId?: string
  alt: string
  uploadedAlt?: string
  error?: string
}

export interface MediaAttachments {
  attachments: Ref<Attachment[]>
  hasAttachments: ComputedRef<boolean>
  allHaveAlt: ComputedRef<boolean>
  addFiles: (files: File[], limits: InstanceLimits) => string | null
  removeAttachment: (localId: number) => void
  setAlt: (localId: number, alt: string) => void
  clearAll: () => void
  uploadAll: (auth: MediaAuth) => Promise<string[] | null>
}

export function useMediaAttachments(): MediaAttachments {
  const attachments = ref<Attachment[]>([])
  let nextLocalId = 1

  const hasAttachments = computed(() => attachments.value.length > 0)
  const allHaveAlt = computed(() => attachments.value.every(a => a.alt.trim().length > 0))

  function addFiles(files: File[], limits: InstanceLimits): string | null {
    let notice: string | null = null
    for (const file of files) {
      if (attachments.value.length >= MAX_ATTACHMENTS) {
        notice = `Up to ${MAX_ATTACHMENTS} images per post.`
        break
      }
      const invalid = validateImageFile(file, limits)
      if (invalid) {
        notice = notice ?? invalid
        continue
      }
      attachments.value.push({
        localId: nextLocalId++,
        file,
        previewUrl: URL.createObjectURL(file),
        status: 'pending',
        alt: '',
      })
    }
    return notice
  }

  function removeAttachment(localId: number) {
    const idx = attachments.value.findIndex(a => a.localId === localId)
    if (idx === -1)
      return
    const target = attachments.value[idx]
    if (!target)
      return
    URL.revokeObjectURL(target.previewUrl)
    attachments.value.splice(idx, 1)
  }

  function setAlt(localId: number, alt: string) {
    const target = attachments.value.find(a => a.localId === localId)
    if (target)
      target.alt = alt
  }

  function clearAll() {
    for (const a of attachments.value)
      URL.revokeObjectURL(a.previewUrl)
    attachments.value = []
  }

  // Uploads pending/errored attachments (alt travels as the upload
  // description) and re-syncs alt on already-uploaded ones left over from a
  // failed submit. Returns media ids in display order, or null on any failure.
  async function uploadAll(auth: MediaAuth): Promise<string[] | null> {
    let failed = false
    for (const a of attachments.value) {
      try {
        if (a.mediaId) {
          if (a.uploadedAlt !== a.alt)
            await updateMediaDescription(a.mediaId, a.alt, auth)
          a.uploadedAlt = a.alt
          a.status = 'uploaded'
          a.error = undefined
          continue
        }
        a.status = 'uploading'
        a.error = undefined
        a.mediaId = await uploadMedia(a.file, a.alt, auth)
        a.uploadedAlt = a.alt
        a.status = 'uploaded'
      }
      catch (e) {
        a.status = 'error'
        a.error = e instanceof Error ? e.message : 'Image upload failed. Please try again.'
        failed = true
      }
    }
    if (failed)
      return null
    return attachments.value.flatMap(a => a.mediaId ? [a.mediaId] : [])
  }

  return { attachments, hasAttachments, allHaveAlt, addFiles, removeAttachment, setAlt, clearAll, uploadAll }
}
