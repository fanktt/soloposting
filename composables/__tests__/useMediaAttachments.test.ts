import { beforeEach, describe, expect, it, vi } from 'vitest'
import { updateMediaDescription, uploadMedia } from '@/services/mediaService'
import { DEFAULT_INSTANCE_LIMITS } from '@/services/postingService'
import { MAX_ATTACHMENTS, useMediaAttachments } from '../useMediaAttachments'

vi.mock('@/services/mediaService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/mediaService')>()
  return {
    ...actual,
    uploadMedia: vi.fn(),
    updateMediaDescription: vi.fn(),
  }
})

const AUTH = { instanceUrl: 'example.social', accessToken: 'token' }

function pngFile(bytes = 10, name = 'a.png') {
  return new File([new Uint8Array(bytes)], name, { type: 'image/png' })
}

describe('useMediaAttachments', () => {
  beforeEach(() => {
    vi.mocked(uploadMedia).mockReset()
    vi.mocked(updateMediaDescription).mockReset()
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    })
  })

  it('adds valid files as pending attachments with previews', () => {
    const m = useMediaAttachments()
    const notice = m.addFiles([pngFile(), pngFile(10, 'b.png')], DEFAULT_INSTANCE_LIMITS)

    expect(notice).toBeNull()
    expect(m.attachments.value).toHaveLength(2)
    expect(m.attachments.value[0]).toMatchObject({ status: 'pending', alt: '', previewUrl: 'blob:mock' })
    expect(m.hasAttachments.value).toBe(true)
  })

  it('caps at MAX_ATTACHMENTS and returns a notice', () => {
    const m = useMediaAttachments()
    const files = Array.from({ length: MAX_ATTACHMENTS + 2 }, (_, i) => pngFile(10, `f${i}.png`))
    const notice = m.addFiles(files, DEFAULT_INSTANCE_LIMITS)

    expect(m.attachments.value).toHaveLength(MAX_ATTACHMENTS)
    expect(notice).toMatch(/4 images/)
  })

  it('rejects invalid files with a notice but keeps valid ones', () => {
    const m = useMediaAttachments()
    const limits = { ...DEFAULT_INSTANCE_LIMITS, imageSizeLimit: 100 }
    const notice = m.addFiles([pngFile(200, 'big.png'), pngFile(10, 'ok.png')], limits)

    expect(m.attachments.value).toHaveLength(1)
    expect(notice).toMatch(/too large/i)
  })

  it('tracks alt validity', () => {
    const m = useMediaAttachments()
    m.addFiles([pngFile()], DEFAULT_INSTANCE_LIMITS)
    expect(m.allHaveAlt.value).toBe(false)
    m.setAlt(m.attachments.value[0]!.localId, 'a red square')
    expect(m.allHaveAlt.value).toBe(true)
  })

  it('removes an attachment and revokes its preview', () => {
    const m = useMediaAttachments()
    m.addFiles([pngFile()], DEFAULT_INSTANCE_LIMITS)
    m.removeAttachment(m.attachments.value[0]!.localId)

    expect(m.attachments.value).toHaveLength(0)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock')
  })

  it('uploadAll uploads pending attachments with alt as description', async () => {
    vi.mocked(uploadMedia).mockResolvedValueOnce('101').mockResolvedValueOnce('102')
    const m = useMediaAttachments()
    m.addFiles([pngFile(10, 'a.png'), pngFile(10, 'b.png')], DEFAULT_INSTANCE_LIMITS)
    m.setAlt(m.attachments.value[0]!.localId, 'first')
    m.setAlt(m.attachments.value[1]!.localId, 'second')

    const ids = await m.uploadAll(AUTH)

    expect(ids).toEqual(['101', '102'])
    expect(vi.mocked(uploadMedia).mock.calls[0]![1]).toBe('first')
    expect(m.attachments.value.every(a => a.status === 'uploaded')).toBe(true)
  })

  it('uploadAll marks failures, keeps going, and returns null', async () => {
    vi.mocked(uploadMedia)
      .mockRejectedValueOnce(new Error('Too large'))
      .mockResolvedValueOnce('102')
    const m = useMediaAttachments()
    m.addFiles([pngFile(10, 'a.png'), pngFile(10, 'b.png')], DEFAULT_INSTANCE_LIMITS)

    const ids = await m.uploadAll(AUTH)

    expect(ids).toBeNull()
    expect(m.attachments.value[0]).toMatchObject({ status: 'error', error: 'Too large' })
    expect(m.attachments.value[1]!.status).toBe('uploaded')
  })

  it('uploadAll re-syncs alt on already-uploaded attachments instead of re-uploading', async () => {
    vi.mocked(uploadMedia).mockResolvedValueOnce('101')
    vi.mocked(updateMediaDescription).mockResolvedValue()
    const m = useMediaAttachments()
    m.addFiles([pngFile()], DEFAULT_INSTANCE_LIMITS)
    m.setAlt(m.attachments.value[0]!.localId, 'v1')
    await m.uploadAll(AUTH)

    m.setAlt(m.attachments.value[0]!.localId, 'v2')
    const ids = await m.uploadAll(AUTH)

    expect(ids).toEqual(['101'])
    expect(uploadMedia).toHaveBeenCalledTimes(1)
    expect(updateMediaDescription).toHaveBeenCalledWith('101', 'v2', AUTH)
  })

  it('uploadAll skips unchanged descriptions on retry', async () => {
    vi.mocked(uploadMedia).mockResolvedValueOnce('101')
    const m = useMediaAttachments()
    m.addFiles([pngFile()], DEFAULT_INSTANCE_LIMITS)
    m.setAlt(m.attachments.value[0]!.localId, 'unchanged')

    await m.uploadAll(AUTH)
    const ids = await m.uploadAll(AUTH)

    expect(ids).toEqual(['101'])
    expect(uploadMedia).toHaveBeenCalledTimes(1)
    expect(updateMediaDescription).not.toHaveBeenCalled()
  })

  it('retries a failed description update without uploading duplicate media', async () => {
    vi.mocked(uploadMedia).mockResolvedValueOnce('101')
    vi.mocked(updateMediaDescription)
      .mockRejectedValueOnce(new Error('Update failed'))
      .mockResolvedValueOnce()
    const m = useMediaAttachments()
    m.addFiles([pngFile()], DEFAULT_INSTANCE_LIMITS)
    m.setAlt(m.attachments.value[0]!.localId, 'v1')
    await m.uploadAll(AUTH)

    m.setAlt(m.attachments.value[0]!.localId, 'v2')
    expect(await m.uploadAll(AUTH)).toBeNull()
    expect(m.attachments.value[0]).toMatchObject({
      status: 'error',
      mediaId: '101',
      uploadedAlt: 'v1',
    })

    expect(await m.uploadAll(AUTH)).toEqual(['101'])
    expect(uploadMedia).toHaveBeenCalledTimes(1)
    expect(updateMediaDescription).toHaveBeenCalledTimes(2)
    expect(m.attachments.value[0]).toMatchObject({
      status: 'uploaded',
      mediaId: '101',
      uploadedAlt: 'v2',
      error: undefined,
    })
  })

  it('clearAll empties the list and revokes previews', () => {
    const m = useMediaAttachments()
    m.addFiles([pngFile(), pngFile(10, 'b.png')], DEFAULT_INSTANCE_LIMITS)
    m.clearAll()

    expect(m.attachments.value).toHaveLength(0)
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })
})
