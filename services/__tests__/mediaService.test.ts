import { afterEach, describe, expect, it, vi } from 'vitest'
import { updateMediaDescription, uploadMedia, validateImageFile } from '../mediaService'
import { DEFAULT_INSTANCE_LIMITS } from '../postingService'

const AUTH = { instanceUrl: 'example.social', accessToken: 'token' }

function pngFile(bytes = 10, name = 'a.png') {
  return new File([new Uint8Array(bytes)], name, { type: 'image/png' })
}

describe('validateImageFile', () => {
  it('accepts a supported image within the size limit', () => {
    expect(validateImageFile(pngFile(), DEFAULT_INSTANCE_LIMITS)).toBeNull()
  })

  it('rejects unsupported mime types', () => {
    const pdf = new File([new Uint8Array(10)], 'a.pdf', { type: 'application/pdf' })
    expect(validateImageFile(pdf, DEFAULT_INSTANCE_LIMITS)).toMatch(/unsupported/i)
  })

  it('rejects files over the instance size limit, naming the limit in MB', () => {
    const limits = { ...DEFAULT_INSTANCE_LIMITS, imageSizeLimit: 2 * 1024 * 1024 }
    const big = pngFile(2 * 1024 * 1024 + 1)
    expect(validateImageFile(big, limits)).toMatch(/2 MB/)
  })
})

describe('uploadMedia', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('pOSTs multipart form with file and description, returns id', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: '42' }) })
    vi.stubGlobal('fetch', mockFetch)

    const id = await uploadMedia(pngFile(), 'a red square', AUTH)

    expect(id).toBe('42')
    const [url, init] = mockFetch.mock.calls[0]!
    expect(url).toBe('https://example.social/api/v2/media')
    expect(init.method).toBe('POST')
    expect(init.headers.Authorization).toBe('Bearer token')
    const form = init.body as FormData
    expect(form.get('description')).toBe('a red square')
    expect((form.get('file') as File).name).toBe('a.png')
  })

  it('polls after 202 until the media is ready', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 202, json: async () => ({ id: '42' }) })
      .mockResolvedValueOnce({ ok: true, status: 206, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ id: '42' }) })
    vi.stubGlobal('fetch', mockFetch)

    const id = await uploadMedia(pngFile(), 'alt', AUTH, { intervalMs: 0 })

    expect(id).toBe('42')
    expect(mockFetch).toHaveBeenCalledTimes(3)
    expect(mockFetch.mock.calls[1]![0]).toBe('https://example.social/api/v1/media/42')
  })

  it('throws after exhausting poll attempts', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 202, json: async () => ({ id: '42' }) })
      .mockResolvedValue({ ok: true, status: 206, json: async () => ({}) })
    vi.stubGlobal('fetch', mockFetch)

    await expect(uploadMedia(pngFile(), 'alt', AUTH, { intervalMs: 0, maxAttempts: 3 }))
      .rejects
      .toThrow(/timed out/i)
  })

  it('throws the server error message on upload failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({ error: 'File type not allowed' }),
    }))
    await expect(uploadMedia(pngFile(), 'alt', AUTH)).rejects.toThrow('File type not allowed')
  })

  it('throws when a poll request fails', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, status: 202, json: async () => ({ id: '42' }) })
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ error: 'Processing failed' }) })
    vi.stubGlobal('fetch', mockFetch)

    await expect(uploadMedia(pngFile(), 'alt', AUTH, { intervalMs: 0 })).rejects.toThrow('Processing failed')
  })
})

describe('updateMediaDescription', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('pUTs the description', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal('fetch', mockFetch)

    await updateMediaDescription('42', 'new alt', AUTH)

    const [url, init] = mockFetch.mock.calls[0]!
    expect(url).toBe('https://example.social/api/v1/media/42')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(init.body)).toEqual({ description: 'new alt' })
  })

  it('throws the server error message on failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Validation failed' }),
    }))
    await expect(updateMediaDescription('42', 'alt', AUTH)).rejects.toThrow('Validation failed')
  })
})
