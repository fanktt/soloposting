# Image Upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Paste-to-attach images (max 4, mandatory alt text) on Mastodon posts from the side panel, uploading at post time.

**Architecture:** New framework-free `mediaService` (upload + validation), new `useMediaAttachments` composable (attachment state machine), new `AttachmentStrip` component (thumbnail row + expandable alt editor). `postingService` gains instance-limit fetching and `media_ids`. `HighlightedTextarea` intercepts image pastes. `PostView` wires it together.

**Tech Stack:** WXT + Vue 3 + TypeScript, Vitest (happy-dom, @vue/test-utils), Mastodon REST API.

**Spec:** `docs/superpowers/specs/2026-07-20-image-upload-design.md`

## Global Constraints

- Package manager: **pnpm** only. Never `npm install`.
- ESLint (`@antfu/eslint-config`): regexes at **module scope**; multi-statement arrow bodies **multi-line**. `pnpm lint` must pass.
- Both Chrome and Firefox must work; use `browser.*`, no Chrome-only APIs without guards.
- Path alias `@/` = project root.
- Tests co-located in `__tests__/` next to code; pure logic only in Vitest — browser behavior (paste, objectURL rendering) verified manually.
- Max 4 images per post; alt text mandatory; upload happens at Post time only.
- Instance limits come from `/api/v2/instance` `configuration.media_attachments`: `image_size_limit` (fallback 16777216), `supported_mime_types` (image/* subset; fallback jpeg/png/gif/webp/heic/heif/avif), `description_limit` (fallback 1500).
- All user-facing copy in English, sentence case, terse (matches existing UI).

---

### Task 1: Instance limits in postingService

Replace `fetchCharLimit` with `fetchInstanceLimits` returning char + media limits; update `PostView` caching.

**Files:**
- Modify: `services/postingService.ts` (replace `fetchCharLimit`)
- Modify: `services/__tests__/postingService.test.ts` (replace `fetchCharLimit` describe block)
- Modify: `entrypoints/sidepanel/views/PostView.vue:45,193-199,234-235` (limits ref + cache key)

**Interfaces:**
- Produces: `interface InstanceLimits { charLimit: number, imageSizeLimit: number, supportedImageTypes: string[], descriptionLimit: number }`, `const DEFAULT_INSTANCE_LIMITS: InstanceLimits`, `async function fetchInstanceLimits(instanceUrl: string): Promise<InstanceLimits>` — all exported from `services/postingService.ts`. Storage key `instanceLimits` replaces `charLimit`.

- [ ] **Step 1: Write failing tests**

In `services/__tests__/postingService.test.ts`, delete the whole `describe('fetchCharLimit', …)` block and add:

```ts
describe('fetchInstanceLimits', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const fullV2 = {
    configuration: {
      statuses: { max_characters: 1000 },
      media_attachments: {
        image_size_limit: 8388608,
        supported_mime_types: ['image/jpeg', 'image/png', 'video/mp4', 'audio/ogg'],
        description_limit: 10000,
      },
    },
  }

  it('reads all limits from v2 API, keeping only image/* mime types', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => fullV2 }))
    expect(await fetchInstanceLimits('mastodon.social')).toEqual({
      charLimit: 1000,
      imageSizeLimit: 8388608,
      supportedImageTypes: ['image/jpeg', 'image/png'],
      descriptionLimit: 10000,
    })
  })

  it('uses defaults for media fields the v2 API omits', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ configuration: { statuses: { max_characters: 777 } } }),
    }))
    const limits = await fetchInstanceLimits('mastodon.social')
    expect(limits.charLimit).toBe(777)
    expect(limits.imageSizeLimit).toBe(16777216)
    expect(limits.descriptionLimit).toBe(1500)
    expect(limits.supportedImageTypes).toContain('image/png')
  })

  it('falls back to v1 max_toot_chars when v2 has no char limit', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ max_toot_chars: 777 }) }))
    expect((await fetchInstanceLimits('mastodon.social')).charLimit).toBe(777)
  })

  it('returns all defaults when fetch throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')))
    expect(await fetchInstanceLimits('mastodon.social')).toEqual(DEFAULT_INSTANCE_LIMITS)
  })

  it('ignores empty or non-image mime list and keeps defaults', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        configuration: {
          statuses: { max_characters: 500 },
          media_attachments: { supported_mime_types: ['video/mp4'] },
        },
      }),
    }))
    const limits = await fetchInstanceLimits('mastodon.social')
    expect(limits.supportedImageTypes).toEqual(DEFAULT_INSTANCE_LIMITS.supportedImageTypes)
  })
})
```

Update the test file's import line to:

```ts
import { DEFAULT_INSTANCE_LIMITS, fetchInstanceLimits, matchLanguage, postStatus, stripHtml } from '../postingService'
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test services/__tests__/postingService.test.ts`
Expected: FAIL — `fetchInstanceLimits` not exported.

- [ ] **Step 3: Implement**

In `services/postingService.ts`, replace the entire `fetchCharLimit` function with:

```ts
export interface InstanceLimits {
  charLimit: number
  imageSizeLimit: number
  supportedImageTypes: string[]
  descriptionLimit: number
}

export const DEFAULT_INSTANCE_LIMITS: InstanceLimits = {
  charLimit: 500,
  imageSizeLimit: 16777216, // 16 MiB, Mastodon's default IMAGE_LIMIT
  supportedImageTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif', 'image/avif'],
  descriptionLimit: 1500,
}

export async function fetchInstanceLimits(instanceUrl: string): Promise<InstanceLimits> {
  const limits: InstanceLimits = {
    ...DEFAULT_INSTANCE_LIMITS,
    supportedImageTypes: [...DEFAULT_INSTANCE_LIMITS.supportedImageTypes],
  }
  let charLimitFound = false
  try {
    const res = await fetch(`https://${instanceUrl}/api/v2/instance`)
    if (res.ok) {
      const data = await res.json()
      const chars = data?.configuration?.statuses?.max_characters
      if (typeof chars === 'number' && chars > 0) {
        limits.charLimit = chars
        charLimitFound = true
      }
      const media = data?.configuration?.media_attachments
      if (typeof media?.image_size_limit === 'number' && media.image_size_limit > 0)
        limits.imageSizeLimit = media.image_size_limit
      const imageTypes = Array.isArray(media?.supported_mime_types)
        ? media.supported_mime_types.filter((t: unknown): t is string => typeof t === 'string' && t.startsWith('image/'))
        : []
      if (imageTypes.length > 0)
        limits.supportedImageTypes = imageTypes
      if (typeof media?.description_limit === 'number' && media.description_limit > 0)
        limits.descriptionLimit = media.description_limit
    }
    if (!charLimitFound) {
      // Old instances without the v2 config expose max_toot_chars on v1
      const res1 = await fetch(`https://${instanceUrl}/api/v1/instance`)
      if (res1.ok) {
        const data = await res1.json()
        const limit = data?.max_toot_chars
        if (typeof limit === 'number' && limit > 0)
          limits.charLimit = limit
      }
    }
  }
  catch { /* ignore — defaults stand */ }
  return limits
}
```

In `entrypoints/sidepanel/views/PostView.vue`:

Replace (line 45-46):

```ts
const charLimit = ref(500)
const charsLeft = computed(() => charLimit.value - text.value.length)
```

with:

```ts
const instanceLimits = ref<InstanceLimits>(DEFAULT_INSTANCE_LIMITS)
const charsLeft = computed(() => instanceLimits.value.charLimit - text.value.length)
```

Add to imports from `@/services/postingService`: `DEFAULT_INSTANCE_LIMITS`, `fetchInstanceLimits`; add `import type { InstanceLimits } from '@/services/postingService'`; drop `fetchCharLimit`.

Replace the char-limit block inside `loadAuth` (lines 193-199):

```ts
  const { instanceLimits: cachedLimits } = await browser.storage.local.get('instanceLimits') as { instanceLimits?: InstanceLimits }
  if (cachedLimits)
    instanceLimits.value = cachedLimits
  fetchInstanceLimits(stored.instanceUrl).then((limits) => {
    instanceLimits.value = limits
    browser.storage.local.set({ instanceLimits: limits })
  }).catch(() => {})
```

In `onMounted`, extend the legacy-key cleanup line to also drop the old cache:

```ts
  // Drop legacy focus-mode preference and old charLimit cache if present
  browser.storage.local.remove(['focusModeEnabled', 'charLimit'])
```

- [ ] **Step 4: Run tests + type check**

Run: `pnpm test` then `pnpm run compile`
Expected: all tests PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add services/postingService.ts services/__tests__/postingService.test.ts entrypoints/sidepanel/views/PostView.vue
git commit -m "feat: fetch media limits from instance API"
```

---

### Task 2: media_ids in postStatus

**Files:**
- Modify: `services/postingService.ts:42-49,130-169`
- Modify: `services/__tests__/postingService.test.ts` (add tests to `describe('postStatus')`)

**Interfaces:**
- Produces: `PostParams` gains optional `mediaIds?: string[]`; request body carries `media_ids` when non-empty (both first attempt and quote-policy retry).

- [ ] **Step 1: Write failing tests**

Add inside `describe('postStatus', …)`:

```ts
  it('includes media_ids when provided', async () => {
    const mockFetch = mockFetchJson({ url: 'https://example.social/@user/1' })
    vi.stubGlobal('fetch', mockFetch)

    await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'anyone',
      accessToken: 'token',
      instanceUrl: 'example.social',
      mediaIds: ['101', '102'],
    })

    expect(parseBody(0, mockFetch).media_ids).toEqual(['101', '102'])
  })

  it('omits media_ids when not provided', async () => {
    const mockFetch = mockFetchJson({ url: 'https://example.social/@user/1' })
    vi.stubGlobal('fetch', mockFetch)

    await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'anyone',
      accessToken: 'token',
      instanceUrl: 'example.social',
    })

    expect(parseBody(0, mockFetch)).not.toHaveProperty('media_ids')
  })

  it('keeps media_ids on the quote-policy retry', async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 422, json: async () => ({ error: 'Unprocessable entity' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ url: 'https://example.social/@user/1' }) })
    vi.stubGlobal('fetch', mockFetch)

    await postStatus({
      text: 'hello',
      language: 'en',
      visibility: 'public',
      quotePolicy: 'nobody',
      accessToken: 'token',
      instanceUrl: 'example.social',
      mediaIds: ['101'],
    })

    expect(parseBody(1, mockFetch).media_ids).toEqual(['101'])
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test services/__tests__/postingService.test.ts`
Expected: FAIL — `media_ids` missing from body (and TS error on `mediaIds` param).

- [ ] **Step 3: Implement**

In `PostParams`, add:

```ts
  mediaIds?: string[]
```

In `postStatus`, destructure `mediaIds` and build the body as:

```ts
  const { text, language, visibility, quotePolicy, accessToken, instanceUrl, mediaIds } = params
  // …headers unchanged…
  const bodyWithQuote = {
    status: text,
    language,
    visibility,
    ...(mediaIds && mediaIds.length > 0 ? { media_ids: mediaIds } : {}),
    [QUOTE_POLICY_PARAM]: QUOTE_API_VALUES[quotePolicy],
  }
```

(The retry path already spreads `bodyWithQuote` minus the quote key, so `media_ids` survives automatically.)

- [ ] **Step 4: Run tests**

Run: `pnpm test services/__tests__/postingService.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add services/postingService.ts services/__tests__/postingService.test.ts
git commit -m "feat: attach media_ids to status post"
```

---

### Task 3: mediaService (upload, describe, validate)

**Files:**
- Create: `services/mediaService.ts`
- Create: `services/__tests__/mediaService.test.ts`

**Interfaces:**
- Consumes: `InstanceLimits` type from `services/postingService.ts`.
- Produces (all exported from `services/mediaService.ts`):
  - `interface MediaAuth { instanceUrl: string, accessToken: string }`
  - `function validateImageFile(file: File, limits: InstanceLimits): string | null` — error message, or null when acceptable
  - `async function uploadMedia(file: File, description: string, auth: MediaAuth, poll?: { intervalMs?: number, maxAttempts?: number }): Promise<string>` — resolves media id; polls on HTTP 202 (defaults 1000 ms × 30)
  - `async function updateMediaDescription(id: string, description: string, auth: MediaAuth): Promise<void>`

- [ ] **Step 1: Write failing tests**

Create `services/__tests__/mediaService.test.ts`:

```ts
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

  it('POSTs multipart form with file and description, returns id', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: '42' }) })
    vi.stubGlobal('fetch', mockFetch)

    const id = await uploadMedia(pngFile(), 'a red square', AUTH)

    expect(id).toBe('42')
    const [url, init] = mockFetch.mock.calls[0]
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
    expect(mockFetch.mock.calls[1][0]).toBe('https://example.social/api/v1/media/42')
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

  it('PUTs the description', async () => {
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal('fetch', mockFetch)

    await updateMediaDescription('42', 'new alt', AUTH)

    const [url, init] = mockFetch.mock.calls[0]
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test services/__tests__/mediaService.test.ts`
Expected: FAIL — cannot resolve `../mediaService`.

- [ ] **Step 3: Implement**

Create `services/mediaService.ts`:

```ts
import type { InstanceLimits } from './postingService'

// ── Types ───────────────────────────────────────────────────────────────────

export interface MediaAuth {
  instanceUrl: string
  accessToken: string
}

export interface PollOptions {
  intervalMs?: number
  maxAttempts?: number
}

// ── Validation ──────────────────────────────────────────────────────────────

export function validateImageFile(file: File, limits: InstanceLimits): string | null {
  if (!limits.supportedImageTypes.includes(file.type))
    return 'Unsupported image type.'
  if (file.size > limits.imageSizeLimit) {
    const mb = Math.floor(limits.imageSizeLimit / (1024 * 1024))
    return `Image too large (max ${mb} MB).`
  }
  return null
}

// ── API functions ────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

async function throwMediaError(res: Response): Promise<never> {
  const data = await res.json().catch(() => ({})) as { error?: string }
  throw new Error(data.error ?? 'Image upload failed. Please try again.')
}

export async function uploadMedia(
  file: File,
  description: string,
  auth: MediaAuth,
  poll: PollOptions = {},
): Promise<string> {
  const { intervalMs = 1000, maxAttempts = 30 } = poll
  const headers = { Authorization: `Bearer ${auth.accessToken}` }

  const form = new FormData()
  form.append('file', file)
  if (description)
    form.append('description', description)

  const res = await fetch(`https://${auth.instanceUrl}/api/v2/media`, {
    method: 'POST',
    headers,
    body: form,
  })
  if (!res.ok)
    return throwMediaError(res)
  const data = await res.json() as { id?: string }
  if (typeof data.id !== 'string')
    throw new Error('Image upload failed. Please try again.')
  if (res.status !== 202)
    return data.id

  // 202: the server is still processing the media — poll until ready.
  // GET /api/v1/media/:id answers 206 while processing, 200 when done.
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(intervalMs)
    const check = await fetch(`https://${auth.instanceUrl}/api/v1/media/${data.id}`, { headers })
    if (check.status === 206)
      continue
    if (check.ok)
      return data.id
    return throwMediaError(check)
  }
  throw new Error('Image processing timed out. Please try again.')
}

export async function updateMediaDescription(
  id: string,
  description: string,
  auth: MediaAuth,
): Promise<void> {
  const res = await fetch(`https://${auth.instanceUrl}/api/v1/media/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${auth.accessToken}`,
    },
    body: JSON.stringify({ description }),
  })
  if (!res.ok)
    return throwMediaError(res)
}
```

- [ ] **Step 4: Run tests**

Run: `pnpm test services/__tests__/mediaService.test.ts`
Expected: PASS (all).

- [ ] **Step 5: Commit**

```bash
git add services/mediaService.ts services/__tests__/mediaService.test.ts
git commit -m "feat: add mediaService for Mastodon media upload"
```

---

### Task 4: useMediaAttachments composable

**Files:**
- Create: `composables/useMediaAttachments.ts`
- Create: `composables/__tests__/useMediaAttachments.test.ts`

**Interfaces:**
- Consumes: `uploadMedia(file, description, auth)`, `updateMediaDescription(id, description, auth)`, `validateImageFile(file, limits)`, `MediaAuth` from `@/services/mediaService`; `InstanceLimits` from `@/services/postingService`.
- Produces (from `@/composables/useMediaAttachments`):
  - `const MAX_ATTACHMENTS = 4`
  - `type AttachmentStatus = 'pending' | 'uploading' | 'uploaded' | 'error'`
  - `interface Attachment { localId: number, file: File, previewUrl: string, status: AttachmentStatus, mediaId?: string, alt: string, error?: string }`
  - `function useMediaAttachments()` returning `{ attachments: Ref<Attachment[]>, hasAttachments: ComputedRef<boolean>, allHaveAlt: ComputedRef<boolean>, addFiles(files: File[], limits: InstanceLimits): string | null, removeAttachment(localId: number): void, setAlt(localId: number, alt: string): void, clearAll(): void, uploadAll(auth: MediaAuth): Promise<string[] | null> }`
  - `addFiles` returns a user-facing notice string on any rejection (cap, type, size), else null.
  - `uploadAll` returns media ids in display order, or null when any attachment failed (failed ones carry `status: 'error'` + `error`).

- [ ] **Step 1: Write failing tests**

Create `composables/__tests__/useMediaAttachments.test.ts`:

```ts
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
    m.setAlt(m.attachments.value[0].localId, 'a red square')
    expect(m.allHaveAlt.value).toBe(true)
  })

  it('removes an attachment and revokes its preview', () => {
    const m = useMediaAttachments()
    m.addFiles([pngFile()], DEFAULT_INSTANCE_LIMITS)
    m.removeAttachment(m.attachments.value[0].localId)

    expect(m.attachments.value).toHaveLength(0)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock')
  })

  it('uploadAll uploads pending attachments with alt as description', async () => {
    vi.mocked(uploadMedia).mockResolvedValueOnce('101').mockResolvedValueOnce('102')
    const m = useMediaAttachments()
    m.addFiles([pngFile(10, 'a.png'), pngFile(10, 'b.png')], DEFAULT_INSTANCE_LIMITS)
    m.setAlt(m.attachments.value[0].localId, 'first')
    m.setAlt(m.attachments.value[1].localId, 'second')

    const ids = await m.uploadAll(AUTH)

    expect(ids).toEqual(['101', '102'])
    expect(vi.mocked(uploadMedia).mock.calls[0][1]).toBe('first')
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
    expect(m.attachments.value[1].status).toBe('uploaded')
  })

  it('uploadAll re-syncs alt on already-uploaded attachments instead of re-uploading', async () => {
    vi.mocked(uploadMedia).mockResolvedValueOnce('101')
    vi.mocked(updateMediaDescription).mockResolvedValue()
    const m = useMediaAttachments()
    m.addFiles([pngFile()], DEFAULT_INSTANCE_LIMITS)
    m.setAlt(m.attachments.value[0].localId, 'v1')
    await m.uploadAll(AUTH)

    m.setAlt(m.attachments.value[0].localId, 'v2')
    const ids = await m.uploadAll(AUTH)

    expect(ids).toEqual(['101'])
    expect(uploadMedia).toHaveBeenCalledTimes(1)
    expect(updateMediaDescription).toHaveBeenCalledWith('101', 'v2', AUTH)
  })

  it('clearAll empties the list and revokes previews', () => {
    const m = useMediaAttachments()
    m.addFiles([pngFile(), pngFile(10, 'b.png')], DEFAULT_INSTANCE_LIMITS)
    m.clearAll()

    expect(m.attachments.value).toHaveLength(0)
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test composables/__tests__/useMediaAttachments.test.ts`
Expected: FAIL — cannot resolve `../useMediaAttachments`.

- [ ] **Step 3: Implement**

Create `composables/useMediaAttachments.ts`:

```ts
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
    URL.revokeObjectURL(attachments.value[idx].previewUrl)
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
        if (a.status === 'uploaded' && a.mediaId) {
          await updateMediaDescription(a.mediaId, a.alt, auth)
          continue
        }
        a.status = 'uploading'
        a.error = undefined
        a.mediaId = await uploadMedia(a.file, a.alt, auth)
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
```

- [ ] **Step 4: Run tests**

Run: `pnpm test composables/__tests__/useMediaAttachments.test.ts`
Expected: PASS (all).

- [ ] **Step 5: Commit**

```bash
git add composables/useMediaAttachments.ts composables/__tests__/useMediaAttachments.test.ts
git commit -m "feat: add media attachment state composable"
```

---

### Task 5: Paste interception in HighlightedTextarea

**Files:**
- Modify: `components/HighlightedTextarea.vue:16,180-194`
- Modify: `components/__tests__/HighlightedTextarea.test.ts` (add tests)

**Interfaces:**
- Produces: new emit `pasteFiles: [files: File[]]` — fired (with `preventDefault`) only when the clipboard holds files; plain text pastes keep default behavior.

- [ ] **Step 1: Write failing tests**

Add to `components/__tests__/HighlightedTextarea.test.ts` inside the existing `describe`:

```ts
  it('emits pasteFiles and prevents default when clipboard holds files', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })
    const file = new File([new Uint8Array(4)], 'a.png', { type: 'image/png' })

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('paste', { clipboardData: { files: [file] } })

    expect(wrapper.emitted('pasteFiles')).toHaveLength(1)
    expect(wrapper.emitted('pasteFiles')?.at(0)).toEqual([[file]])
  })

  it('does not emit pasteFiles for text-only pastes', async () => {
    const wrapper = mount(HighlightedTextarea, {
      props: { modelValue: '' },
    })

    const editor = wrapper.get('[role="textbox"]')
    await editor.trigger('paste', { clipboardData: { files: [] } })

    expect(wrapper.emitted('pasteFiles')).toBeUndefined()
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test components/__tests__/HighlightedTextarea.test.ts`
Expected: new tests FAIL (`pasteFiles` never emitted); existing tests still PASS.

- [ ] **Step 3: Implement**

In `components/HighlightedTextarea.vue`, replace the emits line:

```ts
const emit = defineEmits<{
  'update:modelValue': [value: string]
  'pasteFiles': [files: File[]]
}>()
```

Add handler (near `onInput`):

```ts
function onPaste(event: ClipboardEvent) {
  const files = Array.from(event.clipboardData?.files ?? [])
  if (files.length === 0)
    return
  event.preventDefault()
  emit('pasteFiles', files)
}
```

Add `@paste="onPaste"` to the editor `<div>` in the template (next to `@input`).

- [ ] **Step 4: Run tests**

Run: `pnpm test components/__tests__/HighlightedTextarea.test.ts`
Expected: PASS (all).

- [ ] **Step 5: Commit**

```bash
git add components/HighlightedTextarea.vue components/__tests__/HighlightedTextarea.test.ts
git commit -m "feat: emit pasted files from editor"
```

---

### Task 6: AttachmentStrip component

**Files:**
- Create: `components/AttachmentStrip.vue`
- Create: `components/__tests__/AttachmentStrip.test.ts`

**Interfaces:**
- Consumes: `Attachment` type from `@/composables/useMediaAttachments`.
- Produces: component with props `{ attachments: Attachment[], disabled?: boolean, descriptionLimit: number }`, emits `removeAttachment: [localId: number]` and `updateAlt: [localId: number, alt: string]`, and exposes `collapse(): void` (parent calls it when the editor regains focus).

- [ ] **Step 1: Write failing tests**

Create `components/__tests__/AttachmentStrip.test.ts`:

```ts
import type { Attachment } from '@/composables/useMediaAttachments'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AttachmentStrip from '../AttachmentStrip.vue'

function makeAttachment(overrides: Partial<Attachment> = {}): Attachment {
  return {
    localId: 1,
    file: new File([new Uint8Array(4)], 'a.png', { type: 'image/png' }),
    previewUrl: 'blob:mock-1',
    status: 'pending',
    alt: '',
    ...overrides,
  }
}

function mountStrip(attachments: Attachment[]) {
  return mount(AttachmentStrip, {
    props: { attachments, descriptionLimit: 1500 },
  })
}

describe('attachment strip', () => {
  it('renders one thumbnail per attachment', () => {
    const wrapper = mountStrip([makeAttachment(), makeAttachment({ localId: 2, previewUrl: 'blob:mock-2' })])
    expect(wrapper.findAll('.thumb')).toHaveLength(2)
  })

  it('shows a warning badge when alt is missing and none when filled', () => {
    const wrapper = mountStrip([
      makeAttachment(),
      makeAttachment({ localId: 2, alt: 'described' }),
    ])
    const thumbs = wrapper.findAll('.thumb')
    expect(thumbs[0].find('.badge.warn').exists()).toBe(true)
    expect(thumbs[1].find('.badge').exists()).toBe(false)
  })

  it('shows uploaded and uploading badges by status', () => {
    const wrapper = mountStrip([
      makeAttachment({ alt: 'x', status: 'uploaded' }),
      makeAttachment({ localId: 2, alt: 'x', status: 'uploading' }),
    ])
    const thumbs = wrapper.findAll('.thumb')
    expect(thumbs[0].find('.badge.done').exists()).toBe(true)
    expect(thumbs[1].find('.badge.spinner').exists()).toBe(true)
  })

  it('expands the alt editor on thumbnail click and emits updateAlt on input', async () => {
    const wrapper = mountStrip([makeAttachment()])
    expect(wrapper.find('.alt-input').exists()).toBe(false)

    await wrapper.get('.thumb').trigger('click')
    const input = wrapper.get('.alt-input')
    await input.setValue('a red square')

    expect(wrapper.emitted('updateAlt')?.at(-1)).toEqual([1, 'a red square'])
  })

  it('emits removeAttachment from the expanded editor', async () => {
    const wrapper = mountStrip([makeAttachment()])
    await wrapper.get('.thumb').trigger('click')
    await wrapper.get('.btn-remove').trigger('click')

    expect(wrapper.emitted('removeAttachment')).toEqual([[1]])
  })

  it('shows the attachment error in the expanded editor', async () => {
    const wrapper = mountStrip([makeAttachment({ status: 'error', error: 'Too large' })])
    await wrapper.get('.thumb').trigger('click')
    expect(wrapper.get('.attach-error').text()).toBe('Too large')
  })

  it('collapse() closes the editor', async () => {
    const wrapper = mountStrip([makeAttachment()])
    await wrapper.get('.thumb').trigger('click')
    expect(wrapper.find('.alt-input').exists()).toBe(true)

    wrapper.vm.collapse()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.alt-input').exists()).toBe(false)
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test components/__tests__/AttachmentStrip.test.ts`
Expected: FAIL — cannot resolve `../AttachmentStrip.vue`.

- [ ] **Step 3: Implement**

Create `components/AttachmentStrip.vue`:

```vue
<!-- components/AttachmentStrip.vue -->
<script lang="ts" setup>
import type { Attachment } from '@/composables/useMediaAttachments'
import { computed, ref } from 'vue'

const props = defineProps<{
  attachments: Attachment[]
  disabled?: boolean
  descriptionLimit: number
}>()

const emit = defineEmits<{
  removeAttachment: [localId: number]
  updateAlt: [localId: number, alt: string]
}>()

const expandedId = ref<number | null>(null)

const expanded = computed(() =>
  props.attachments.find(a => a.localId === expandedId.value) ?? null)

function toggleExpanded(localId: number) {
  expandedId.value = expandedId.value === localId ? null : localId
}

function collapse() {
  expandedId.value = null
}

function onAltInput(localId: number, event: Event) {
  emit('updateAlt', localId, (event.target as HTMLTextAreaElement).value)
}

function remove(localId: number) {
  expandedId.value = null
  emit('removeAttachment', localId)
}

function thumbLabel(a: Attachment): string {
  return a.alt.trim() ? `Image: ${a.alt}` : 'Image, alt text missing'
}

defineExpose({ collapse })
</script>

<template>
  <div class="attachment-strip">
    <div class="thumbs">
      <button
        v-for="a in attachments"
        :key="a.localId"
        type="button"
        class="thumb"
        :class="{ selected: expandedId === a.localId, failed: a.status === 'error' }"
        :disabled="disabled"
        :aria-expanded="expandedId === a.localId"
        :aria-label="thumbLabel(a)"
        @click="toggleExpanded(a.localId)"
      >
        <img :src="a.previewUrl" alt="">
        <span v-if="a.status === 'uploading'" class="badge spinner" role="status" aria-label="Uploading" />
        <span v-else-if="a.status === 'uploaded'" class="badge done" aria-label="Uploaded">✓</span>
        <span v-else-if="a.status === 'error' || !a.alt.trim()" class="badge warn" aria-label="Needs attention">!</span>
      </button>
    </div>

    <div v-if="expanded" class="alt-editor">
      <p v-if="expanded.error" class="attach-error" role="alert">
        {{ expanded.error }}
      </p>
      <textarea
        class="alt-input"
        :value="expanded.alt"
        :maxlength="descriptionLimit"
        :disabled="disabled"
        placeholder="Describe the image (required)"
        rows="2"
        aria-label="Image alt text"
        @input="onAltInput(expanded.localId, $event)"
      />
      <div class="alt-actions">
        <button type="button" class="btn-remove" :disabled="disabled" @click="remove(expanded.localId)">
          Remove
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.attachment-strip {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.thumbs {
  display: flex;
  gap: var(--space-2);
}
.thumb {
  position: relative;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: none;
  cursor: pointer;
  overflow: hidden;
  flex: none;
}
.thumb.selected {
  border-color: var(--color-accent);
}
.thumb.failed {
  border-color: var(--color-danger);
}
.thumb:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.badge {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 10px;
  line-height: 1;
  background: var(--color-select-bg);
  color: var(--color-text);
}
.badge.done {
  color: var(--color-success);
}
.badge.warn {
  color: var(--color-warning);
}
.badge.spinner {
  border: 2px solid var(--color-border);
  border-top-color: var(--color-accent);
  background: transparent;
  animation: attachment-spin 0.8s linear infinite;
}
@keyframes attachment-spin {
  to {
    transform: rotate(360deg);
  }
}
.alt-editor {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.alt-input {
  background: var(--color-select-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text);
  font-size: var(--text-md);
  font-family: inherit;
  padding: var(--space-1) var(--space-2);
  resize: vertical;
  width: 100%;
}
.alt-input:disabled {
  opacity: 0.4;
}
.attach-error {
  font-size: var(--text-base);
  color: var(--color-danger);
  margin: 0;
}
.alt-actions {
  display: flex;
  justify-content: flex-end;
}
.btn-remove {
  padding: var(--space-1);
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  font-size: var(--text-md);
  cursor: pointer;
  transition: color 0.15s;
}
.btn-remove:not(:disabled):hover {
  color: var(--color-danger);
}
.btn-remove:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}
</style>
```

- [ ] **Step 4: Run tests**

Run: `pnpm test components/__tests__/AttachmentStrip.test.ts`
Expected: PASS (all).

- [ ] **Step 5: Commit**

```bash
git add components/AttachmentStrip.vue components/__tests__/AttachmentStrip.test.ts
git commit -m "feat: add attachment strip with alt editor"
```

---

### Task 7: PostView integration

Wire paste → attachments → strip → submit. No new unit tests (view wiring; covered by service/composable/component tests + manual pass in Task 8).

**Files:**
- Modify: `entrypoints/sidepanel/views/PostView.vue`

**Interfaces:**
- Consumes: everything produced by Tasks 1-6.

- [ ] **Step 1: Script changes**

In `entrypoints/sidepanel/views/PostView.vue` `<script setup>`:

Add imports:

```ts
import AttachmentStrip from '@/components/AttachmentStrip.vue'
import { useMediaAttachments } from '@/composables/useMediaAttachments'
```

Add after the `editorRef` declaration:

```ts
const stripRef = ref<InstanceType<typeof AttachmentStrip>>()
const {
  attachments,
  hasAttachments,
  allHaveAlt,
  addFiles,
  removeAttachment,
  setAlt,
  clearAll,
  uploadAll,
} = useMediaAttachments()
const attachNotice = ref('')
```

Add a timer next to the existing ones:

```ts
const attachNoticeTimer = useTimer()
```

Add handlers (near `insertPageLink`):

```ts
function handlePasteFiles(files: File[]) {
  const notice = addFiles(files, instanceLimits.value)
  if (notice) {
    attachNotice.value = notice
    attachNoticeTimer.set(() => {
      attachNotice.value = ''
    }, 4000)
  }
}

function handleEditorFocus() {
  showOptions.value = false
  stripRef.value?.collapse()
}
```

Replace `canPost`:

```ts
const canPost = computed(() => {
  const hasContent = text.value.trim().length > 0 || hasAttachments.value
  const attachmentsOk = !hasAttachments.value || allHaveAlt.value
  return hasContent && attachmentsOk && !submitting.value && !postSuccess.value && charsLeft.value >= 0
})
```

Update `handleClear` to cover attachments:

```ts
function handleClear() {
  if (!text.value.trim() && !hasAttachments.value) {
    focusTextarea()
    return
  }
  if (confirmingClear.value) {
    text.value = ''
    clearAll()
    clearClearConfirm()
    focusTextarea()
    return
  }
  confirmingClear.value = true
  clearConfirmTimer.set(() => {
    confirmingClear.value = false
  }, CLEAR_CONFIRM_TIMEOUT)
}
```

Update `submit`:

```ts
async function submit() {
  if (!canPost.value)
    return
  clearClearConfirm()
  postError.value = ''
  submitting.value = true
  try {
    let mediaIds: string[] | undefined
    if (hasAttachments.value) {
      const ids = await uploadAll({ instanceUrl: instanceUrl.value, accessToken: accessToken.value })
      if (!ids) {
        submitting.value = false
        postError.value = 'Some images failed to upload. Check them and try again.'
        return
      }
      mediaIds = ids
    }
    await postStatus({
      text: text.value,
      language: langCode.value,
      visibility: visibility.value,
      quotePolicy: quotePolicy.value,
      accessToken: accessToken.value,
      instanceUrl: instanceUrl.value,
      mediaIds,
    })
    submitting.value = false
    postSuccess.value = true
    successTimer.set(() => {
      text.value = ''
      clearAll()
      postSuccess.value = false
      focusTextarea()
    }, 2000)
  }
  catch (e) {
    postError.value
      = e instanceof Error ? e.message : 'Something went wrong. Please try again.'
    submitting.value = false
    focusTextarea()
  }
}
```

- [ ] **Step 2: Template changes**

Replace `@focus="showOptions = false"` on `<HighlightedTextarea>` with `@focus="handleEditorFocus"` and add `@paste-files="handlePasteFiles"`:

```vue
      <HighlightedTextarea
        ref="editorRef"
        v-model="text"
        :disabled="postSuccess"
        @focus="handleEditorFocus"
        @keydown="handleEditorShortcut"
        @paste-files="handlePasteFiles"
      />
```

Insert directly after the `<HighlightedTextarea>` element (before `.controls-zone`):

```vue
      <AttachmentStrip
        v-if="attachments.length > 0"
        ref="stripRef"
        :attachments="attachments"
        :disabled="postSuccess || submitting"
        :description-limit="instanceLimits.descriptionLimit"
        @remove-attachment="removeAttachment"
        @update-alt="setAlt"
      />
      <p v-if="attachNotice" class="attach-notice" role="status">
        {{ attachNotice }}
      </p>
```

Update the Clear button's disabled binding:

```vue
            <button class="btn-clear" :disabled="postSuccess || (!text.trim() && !hasAttachments)" @click="handleClear">
```

Add to `<style scoped>`:

```css
.attach-notice {
  font-size: var(--text-base);
  color: var(--color-warning);
  margin: 0;
}
```

- [ ] **Step 3: Full test + type check + lint**

Run: `pnpm test && pnpm run compile && pnpm lint`
Expected: all PASS, no type or lint errors.

- [ ] **Step 4: Commit**

```bash
git add entrypoints/sidepanel/views/PostView.vue
git commit -m "feat: wire image attachments into post view"
```

---

### Task 8: Verification (gates + manual)

**Files:** none (verification only).

- [ ] **Step 1: Run all gates**

Run: `pnpm test && pnpm run compile && pnpm lint && pnpm run build && pnpm run build:firefox`
Expected: everything passes, both builds succeed.

- [ ] **Step 2: Manual smoke test — Chrome**

Run `pnpm run dev`, open the side panel, then verify:

1. Copy an image (e.g. screenshot to clipboard), paste into the editor → thumbnail appears, no text inserted, Post disabled (alt missing, `!` badge).
2. Click thumbnail → alt editor expands; type alt → badge disappears, Post enabled.
3. Paste 5 images → only 4 attach, notice "Up to 4 images per post." appears then fades.
4. Paste a >16 MB image (or set a small limit via a test instance) → rejected with size notice.
5. Post with 2 images + alt → spinners then ✓ per thumbnail, "Posted ✓", attachments and text clear; verify post + alt text on the instance.
6. Post with images and empty text → succeeds (media-only post).
7. Clear with attachments → "Sure?" then clears text + thumbnails.
8. Text-only paste and IME composition still behave as before.

- [ ] **Step 3: Manual smoke test — Firefox**

Run `pnpm run dev:firefox`, repeat checks 1, 2, 5 (paste, alt editor, full post round-trip).

- [ ] **Step 4: Final commit (if fixups were needed)**

```bash
git add -A
git commit -m "fix: image upload polish from manual pass"
```

Skip if the working tree is clean.
