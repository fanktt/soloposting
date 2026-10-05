export interface EncryptedField {
  iv: string
  data: string
}

const KEY_STORAGE = 'cryptoKey'
const ALGO = 'AES-GCM'
const KEY_LENGTH = 256
const IV_LENGTH = 12

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let binary = ''
  for (const byte of bytes)
    binary += String.fromCharCode(byte)
  return btoa(binary)
}

function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++)
    bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function getOrCreateKey(): Promise<CryptoKey> {
  const stored = await browser.storage.local.get(KEY_STORAGE) as Record<string, string>
  if (stored[KEY_STORAGE]) {
    const raw = base64ToBuffer(stored[KEY_STORAGE])
    return crypto.subtle.importKey('raw', raw.buffer as ArrayBuffer, ALGO, true, ['encrypt', 'decrypt'])
  }
  const key = await crypto.subtle.generateKey(
    { name: ALGO, length: KEY_LENGTH },
    true,
    ['encrypt', 'decrypt'],
  )
  const exported = await crypto.subtle.exportKey('raw', key)
  await browser.storage.local.set({ [KEY_STORAGE]: bufferToBase64(exported) })
  return key
}

export async function clearKey(): Promise<void> {
  await browser.storage.local.remove(KEY_STORAGE)
}

export async function encrypt(plaintext: string): Promise<EncryptedField> {
  const key = await getOrCreateKey()
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const encoded = new TextEncoder().encode(plaintext)
  const ciphertext = await crypto.subtle.encrypt({ name: ALGO, iv }, key, encoded)
  return { iv: bufferToBase64(iv), data: bufferToBase64(ciphertext) }
}

export async function decrypt(field: EncryptedField): Promise<string> {
  const key = await getOrCreateKey()
  const iv = base64ToBuffer(field.iv)
  const data = base64ToBuffer(field.data)
  const decrypted = await crypto.subtle.decrypt(
    { name: ALGO, iv: iv.buffer as ArrayBuffer },
    key,
    data.buffer as ArrayBuffer,
  )
  return new TextDecoder().decode(decrypted)
}
