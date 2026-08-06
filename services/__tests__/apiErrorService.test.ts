import { describe, expect, it } from 'vitest'
import { throwApiError } from '../apiErrorService'

describe('throwApiError', () => {
  it('throws the API error message', async () => {
    const response = new Response(JSON.stringify({ error: 'Validation failed' }))

    await expect(throwApiError(response, 'Fallback')).rejects.toThrow('Validation failed')
  })

  it('uses the fallback for malformed JSON', async () => {
    const response = new Response('not json')

    await expect(throwApiError(response, 'Fallback')).rejects.toThrow('Fallback')
  })

  it('uses the fallback when error is not a string', async () => {
    const response = new Response(JSON.stringify({ error: 422 }))

    await expect(throwApiError(response, 'Fallback')).rejects.toThrow('Fallback')
  })
})
