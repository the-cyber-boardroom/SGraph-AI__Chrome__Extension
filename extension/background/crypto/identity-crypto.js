/**
 * SGraph Key Vault -- Identity Crypto Module
 * Ed25519 key generation, signing, and verification.
 * Uses Web Crypto API (Chrome 113+).
 */

import { bufferToBase64Url, base64UrlToBuffer } from './bundle-crypto.js'

/**
 * Generate a new Ed25519 identity key pair.
 * @returns {Promise<{ publicKey: string, privateKey: string }>} Base64url-encoded key pair
 */
export async function generateIdentityKeys() {
    const keyPair = await crypto.subtle.generateKey(
        { name: 'Ed25519' },
        true,
        ['sign', 'verify']
    )

    const publicKeyRaw  = await crypto.subtle.exportKey('raw', keyPair.publicKey)
    const privateKeyRaw = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey)

    return {
        publicKey:  bufferToBase64Url(new Uint8Array(publicKeyRaw)),
        privateKey: bufferToBase64Url(new Uint8Array(privateKeyRaw))
    }
}

/**
 * Sign data with an Ed25519 private key.
 * @param {string} privateKeyBase64url - Base64url-encoded PKCS8 private key
 * @param {string|Uint8Array} data - Data to sign (string will be UTF-8 encoded)
 * @returns {Promise<string>} Base64url-encoded signature
 */
export async function sign(privateKeyBase64url, data) {
    const privateKeyRaw = base64UrlToBuffer(privateKeyBase64url)
    const key = await crypto.subtle.importKey(
        'pkcs8', privateKeyRaw, { name: 'Ed25519' }, false, ['sign']
    )

    const dataBytes = typeof data === 'string' ? new TextEncoder().encode(data) : data
    const signature = await crypto.subtle.sign(
        { name: 'Ed25519' }, key, dataBytes
    )

    return bufferToBase64Url(new Uint8Array(signature))
}

/**
 * Verify an Ed25519 signature.
 * @param {string} publicKeyBase64url - Base64url-encoded raw public key
 * @param {string} signatureBase64url - Base64url-encoded signature
 * @param {string|Uint8Array} data - Original signed data
 * @returns {Promise<boolean>} True if signature is valid
 */
export async function verify(publicKeyBase64url, signatureBase64url, data) {
    const publicKeyRaw = base64UrlToBuffer(publicKeyBase64url)
    const key = await crypto.subtle.importKey(
        'raw', publicKeyRaw, { name: 'Ed25519' }, false, ['verify']
    )

    const signatureBytes = base64UrlToBuffer(signatureBase64url)
    const dataBytes = typeof data === 'string' ? new TextEncoder().encode(data) : data

    return crypto.subtle.verify(
        { name: 'Ed25519' }, key, signatureBytes, dataBytes
    )
}
