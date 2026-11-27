const encoder = new TextEncoder();
const ITERATIONS = 210_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function base64ToBytes(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}
function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return new Uint8Array(bytes).buffer as ArrayBuffer;
}

export async function hashPassword(password: string): Promise<{ salt: string; hash: string }> {
  if (!globalThis.crypto?.subtle) throw new Error('Secure password hashing requires a modern browser or HTTPS.');
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: asArrayBuffer(saltBytes), iterations: ITERATIONS, hash: 'SHA-256' }, key, 256);
  return { salt: bytesToBase64(saltBytes), hash: bytesToBase64(new Uint8Array(bits)) };
}

export async function verifyPassword(password: string, salt: string, expected: string): Promise<boolean> {
  if (!globalThis.crypto?.subtle) throw new Error('Secure password verification requires a modern browser or HTTPS.');
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: asArrayBuffer(base64ToBytes(salt)), iterations: ITERATIONS, hash: 'SHA-256' }, key, 256);
  const actual = new Uint8Array(bits);
  const wanted = base64ToBytes(expected);
  if (actual.length !== wanted.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ wanted[i];
  return diff === 0;
}
