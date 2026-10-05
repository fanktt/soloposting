import { beforeEach, describe, expect, it } from 'vitest'
import { fakeBrowser } from 'wxt/testing/fake-browser'
import { clearKey, decrypt, encrypt } from '../cryptoService'

beforeEach(() => {
  fakeBrowser.reset()
})

describe('cryptoService', () => {
  it('round-trips plaintext through encrypt and decrypt', async () => {
    expect(await decrypt(await encrypt('secret'))).toBe('secret')
  })

  it('clearKey removes the stored key', async () => {
    await encrypt('secret')
    expect(Object.keys(await fakeBrowser.storage.local.get())).toHaveLength(1)

    await clearKey()

    expect(await fakeBrowser.storage.local.get()).toEqual({})
  })
})
