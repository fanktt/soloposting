export async function throwApiError(response: Response, fallback: string): Promise<never> {
  const data = await response.json().catch(() => null) as unknown
  const message = data != null
    && typeof data === 'object'
    && 'error' in data
    && typeof data.error === 'string'
    ? data.error
    : fallback
  throw new Error(message)
}
