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
