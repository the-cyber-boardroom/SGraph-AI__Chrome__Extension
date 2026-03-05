/**
 * SGraph Key Vault -- Key Manager Module
 * Manages the key bundle lifecycle: create, unlock, lock, add/remove room keys.
 * All keys stay in service worker memory -- never stored in plaintext.
 */

import { generateSalt, deriveMasterKey, encryptBundle, decryptBundle, createEmptyBundle } from '../crypto/bundle-crypto.js'
import { generateIdentityKeys }                                                           from '../crypto/identity-crypto.js'
import { saveBundle, loadBundle }                                                         from '../storage/bundle-store.js'

let currentMasterKey = null
let currentBundle    = null
let currentSalt      = null

/**
 * Check if the vault is currently unlocked.
 * @returns {boolean}
 */
export function isUnlocked() {
    return currentBundle !== null && currentMasterKey !== null
}

/**
 * Get the current plaintext bundle (if unlocked).
 * @returns {Object|null} The plaintext bundle or null if locked
 */
export function getBundle() {
    return currentBundle
}

/**
 * Create a new key bundle with a fresh identity key pair.
 * @param {string} passphrase - User's chosen master passphrase
 * @returns {Promise<Object>} The created plaintext bundle
 */
export async function createBundle(passphrase) {
    const identityKeys = await generateIdentityKeys()
    const bundle = createEmptyBundle(identityKeys)
    const salt = generateSalt()
    const masterKey = await deriveMasterKey(passphrase, salt)

    const ciphertextObj = await encryptBundle(masterKey, salt, JSON.stringify(bundle))
    await saveBundle(ciphertextObj)

    currentMasterKey = masterKey
    currentBundle    = bundle
    currentSalt      = salt

    return bundle
}

/**
 * Unlock an existing bundle with the user's passphrase.
 * @param {string} passphrase - User's master passphrase
 * @returns {Promise<Object>} The decrypted plaintext bundle
 */
export async function unlockBundle(passphrase) {
    const ciphertextObj = await loadBundle()
    if (!ciphertextObj) {
        throw new Error('No bundle found. Create one first.')
    }

    const { base64UrlToBuffer } = await import('../crypto/bundle-crypto.js')
    const salt = base64UrlToBuffer(ciphertextObj.salt)
    const masterKey = await deriveMasterKey(passphrase, salt)

    const bundle = await decryptBundle(masterKey, ciphertextObj)

    currentMasterKey = masterKey
    currentBundle    = bundle
    currentSalt      = salt

    return bundle
}

/**
 * Lock the vault -- clear all in-memory keys.
 */
export function lockBundle() {
    currentMasterKey = null
    currentBundle    = null
    currentSalt      = null
}

/**
 * Add a room key to the bundle.
 * @param {string} roomId - The room/vault identifier
 * @param {string} roomKey - The vault key (passphrase:vault_id format)
 * @param {string} name - Human-readable name for the room/vault
 * @returns {Promise<void>}
 */
export async function addRoom(roomId, roomKey, name) {
    if (!isUnlocked()) throw new Error('Vault is locked')

    currentBundle.rooms[roomId] = {
        roomKey,
        name,
        lastUsedAt: new Date().toISOString()
    }
    currentBundle.updatedAt = new Date().toISOString()

    await persistBundle()
}

/**
 * Remove a room key from the bundle.
 * @param {string} roomId - The room/vault identifier to remove
 * @returns {Promise<void>}
 */
export async function removeRoom(roomId) {
    if (!isUnlocked()) throw new Error('Vault is locked')

    delete currentBundle.rooms[roomId]
    currentBundle.updatedAt = new Date().toISOString()

    await persistBundle()
}

/**
 * Get a single room key by ID.
 * @param {string} roomId - The room/vault identifier
 * @returns {string|null} The room key string, or null if not found
 */
export function getRoomKey(roomId) {
    if (!isUnlocked()) return null
    const room = currentBundle.rooms[roomId]
    if (!room) return null

    room.lastUsedAt = new Date().toISOString()
    return room.roomKey
}

/**
 * List all room entries (without exposing keys).
 * @returns {Array<{ roomId: string, name: string, lastUsedAt: string }>}
 */
export function listRooms() {
    if (!isUnlocked()) return []
    return Object.entries(currentBundle.rooms).map(([roomId, room]) => ({
        roomId,
        name: room.name,
        lastUsedAt: room.lastUsedAt
    }))
}

/**
 * Change the master passphrase. Re-encrypts the same plaintext with new passphrase + new salt.
 * @param {string} currentPassphrase - Current passphrase (must decrypt successfully)
 * @param {string} newPassphrase - New passphrase to set
 * @returns {Promise<void>}
 */
export async function changePassphrase(currentPassphrase, newPassphrase) {
    // Verify current passphrase works
    const ciphertextObj = await loadBundle()
    if (!ciphertextObj) throw new Error('No bundle found')

    const { base64UrlToBuffer } = await import('../crypto/bundle-crypto.js')
    const oldSalt = base64UrlToBuffer(ciphertextObj.salt)
    const oldKey = await deriveMasterKey(currentPassphrase, oldSalt)
    const bundle = await decryptBundle(oldKey, ciphertextObj)

    // Re-encrypt with new passphrase and new salt
    const newSalt = generateSalt()
    const newKey = await deriveMasterKey(newPassphrase, newSalt)
    const newCiphertextObj = await encryptBundle(newKey, newSalt, JSON.stringify(bundle))
    await saveBundle(newCiphertextObj)

    currentMasterKey = newKey
    currentBundle    = bundle
    currentSalt      = newSalt
}

/**
 * Get the identity public key (if unlocked).
 * @returns {string|null} Base64url-encoded Ed25519 public key
 */
export function getPublicKey() {
    if (!isUnlocked()) return null
    return currentBundle.identityKeys?.publicKey || null
}

/**
 * Get the identity private key (internal use only -- for signing in service worker).
 * @returns {string|null} Base64url-encoded Ed25519 private key
 */
export function getPrivateKey() {
    if (!isUnlocked()) return null
    return currentBundle.identityKeys?.privateKey || null
}

async function persistBundle() {
    const ciphertextObj = await encryptBundle(currentMasterKey, currentSalt, JSON.stringify(currentBundle))
    await saveBundle(ciphertextObj)
}
