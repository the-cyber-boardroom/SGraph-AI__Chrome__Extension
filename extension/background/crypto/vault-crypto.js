/**
 * SGraph Key Vault -- Vault Crypto Module
 * Interoperable with SGVaultCrypto from sg-vault-crypto.js
 *
 * Uses identical PBKDF2 parameters, salt formats, and key derivation
 * to produce byte-identical output.
 */

const KDF_ITERATIONS = 600000
const KEY_LENGTH     = 256
const FILE_ID_LENGTH = 12

/**
 * Parse a vault key string into passphrase and vault ID.
 * Format: {passphrase}:{vault_id} where vault_id is 8 hex chars.
 * @param {string} fullVaultKey - The full vault key string
 * @returns {{ passphrase: string, vaultId: string }}
 */
export function parseVaultKey(fullVaultKey) {
    const parts = fullVaultKey.split(':')
    if (parts.length < 2) {
        throw new Error('Invalid vault key format. Expected {passphrase}:{vault_id}')
    }
    const vaultId    = parts.pop()
    const passphrase = parts.join(':')
    if (!passphrase) {
        throw new Error('Passphrase cannot be empty')
    }
    if (!/^[0-9a-f]{8}$/.test(vaultId)) {
        throw new Error('vault_id must be 8 hex characters')
    }
    return { passphrase, vaultId }
}

/**
 * Derive read key, write key, tree file ID, and settings file ID from a passphrase and vault ID.
 * Identical to SGVaultCrypto.deriveKeys() -- same parameters, same output.
 * @param {string} passphrase - The vault passphrase
 * @param {string} vaultId - The 8-char hex vault ID
 * @returns {Promise<{ readKey: CryptoKey, writeKey: string, treeFileId: string, settingsFileId: string }>}
 */
export async function deriveVaultKeys(passphrase, vaultId) {
    if (!crypto?.subtle) {
        throw new Error('Web Crypto API not available. Requires secure context (HTTPS or localhost).')
    }

    const encoder         = new TextEncoder()
    const passphraseBytes = encoder.encode(passphrase)

    const keyMaterial = await crypto.subtle.importKey(
        'raw', passphraseBytes, 'PBKDF2', false, ['deriveBits']
    )

    const readSalt  = encoder.encode(`sg-vault-v1:${vaultId}`)
    const writeSalt = encoder.encode(`sg-vault-v1:write:${vaultId}`)

    const [readBits, writeBits] = await Promise.all([
        crypto.subtle.deriveBits(
            { name: 'PBKDF2', salt: readSalt, iterations: KDF_ITERATIONS, hash: 'SHA-256' },
            keyMaterial, KEY_LENGTH
        ),
        crypto.subtle.deriveBits(
            { name: 'PBKDF2', salt: writeSalt, iterations: KDF_ITERATIONS, hash: 'SHA-256' },
            keyMaterial, KEY_LENGTH
        )
    ])

    const readKey = await crypto.subtle.importKey(
        'raw', readBits, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']
    )

    const writeKey = bytesToHex(new Uint8Array(writeBits))

    const hmacKey = await crypto.subtle.importKey(
        'raw', readBits, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    )

    const [treeFileId, settingsFileId] = await Promise.all([
        deriveFileId(hmacKey, `sg-vault-v1:file-id:tree:${vaultId}`),
        deriveFileId(hmacKey, `sg-vault-v1:file-id:settings:${vaultId}`)
    ])

    return { readKey, writeKey, treeFileId, settingsFileId }
}

/**
 * Export an AES-GCM CryptoKey to hex string.
 * @param {CryptoKey} key - The key to export
 * @returns {Promise<string>}
 */
export async function exportKeyToHex(key) {
    const raw = await crypto.subtle.exportKey('raw', key)
    return bytesToHex(new Uint8Array(raw))
}

/**
 * Convert bytes to hex string.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function bytesToHex(bytes) {
    return Array.from(bytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('')
}

async function deriveFileId(hmacKey, input) {
    const buf = await crypto.subtle.sign(
        'HMAC', hmacKey, new TextEncoder().encode(input)
    )
    return bytesToHex(new Uint8Array(buf)).slice(0, FILE_ID_LENGTH)
}
