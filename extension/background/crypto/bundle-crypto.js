/**
 * SGraph Key Vault -- Bundle Crypto Module
 * Encrypts/decrypts the key bundle with user's master passphrase.
 * Uses PBKDF2-HMAC-SHA256 (600k iterations) + AES-256-GCM.
 * Same algorithm family as vault crypto, but with per-bundle random salt.
 */

const KDF_ITERATIONS = 600000
const KEY_LENGTH     = 256
const SALT_LENGTH    = 32
const NONCE_LENGTH   = 12

/**
 * Generate a random salt for a new bundle.
 * @returns {Uint8Array} 32-byte random salt
 */
export function generateSalt() {
    return crypto.getRandomValues(new Uint8Array(SALT_LENGTH))
}

/**
 * Derive a master key from passphrase + salt using PBKDF2.
 * @param {string} passphrase - User's master passphrase
 * @param {Uint8Array} salt - 32-byte random salt
 * @returns {Promise<CryptoKey>} AES-256-GCM key
 */
export async function deriveMasterKey(passphrase, salt) {
    const encoder = new TextEncoder()
    const keyMaterial = await crypto.subtle.importKey(
        'raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveBits']
    )

    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations: KDF_ITERATIONS, hash: 'SHA-256' },
        keyMaterial, KEY_LENGTH
    )

    return crypto.subtle.importKey(
        'raw', bits, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']
    )
}

/**
 * Encrypt a plaintext bundle JSON string.
 * @param {CryptoKey} masterKey - Derived AES-256-GCM key
 * @param {Uint8Array} salt - The salt used to derive the master key
 * @param {string} plaintextJson - JSON string of the plaintext bundle
 * @returns {Promise<Object>} Ciphertext object for storage
 */
export async function encryptBundle(masterKey, salt, plaintextJson) {
    const encoder = new TextEncoder()
    const nonce = crypto.getRandomValues(new Uint8Array(NONCE_LENGTH))

    const ciphertext = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: nonce },
        masterKey,
        encoder.encode(plaintextJson)
    )

    return {
        version: 1,
        salt:    bufferToBase64Url(salt),
        kdfParams: {
            algo:       'PBKDF2',
            iterations: KDF_ITERATIONS,
            hash:       'SHA-256'
        },
        nonce:      bufferToBase64Url(nonce),
        ciphertext: bufferToBase64Url(new Uint8Array(ciphertext))
    }
}

/**
 * Decrypt a ciphertext object back to a plaintext bundle.
 * @param {CryptoKey} masterKey - Derived AES-256-GCM key
 * @param {Object} ciphertextObj - The stored ciphertext object
 * @returns {Promise<Object>} Parsed plaintext bundle
 */
export async function decryptBundle(masterKey, ciphertextObj) {
    const nonce      = base64UrlToBuffer(ciphertextObj.nonce)
    const ciphertext = base64UrlToBuffer(ciphertextObj.ciphertext)

    const plaintext = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: nonce },
        masterKey,
        ciphertext
    )

    const decoder = new TextDecoder()
    return JSON.parse(decoder.decode(plaintext))
}

/**
 * Create a new empty plaintext bundle.
 * @param {{ publicKey: string, privateKey: string }} identityKeys - Ed25519 key pair (base64url)
 * @returns {Object} KeyBundlePlaintext
 */
export function createEmptyBundle(identityKeys) {
    const now = new Date().toISOString()
    return {
        version: 1,
        createdAt: now,
        updatedAt: now,
        identityKeys,
        rooms: {}
    }
}

/**
 * Convert ArrayBuffer/Uint8Array to base64url string.
 * @param {Uint8Array|ArrayBuffer} buffer
 * @returns {string}
 */
export function bufferToBase64Url(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
    let binary = ''
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i])
    }
    return btoa(binary)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
}

/**
 * Convert base64url string to Uint8Array.
 * @param {string} base64url
 * @returns {Uint8Array}
 */
export function base64UrlToBuffer(base64url) {
    let base64 = base64url
        .replace(/-/g, '+')
        .replace(/_/g, '/')
    while (base64.length % 4) base64 += '='
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
    }
    return bytes
}
