/**
 * SGraph Key Vault -- Key Provider Module
 * Handles key requests from pages. Returns only individual room keys, never the full bundle.
 */

import { isUnlocked, getRoomKey, getPublicKey } from './key-manager.js'

/**
 * Handle a key request for a specific room.
 * @param {string} roomId - The room/vault identifier
 * @returns {{ roomKey: string }|{ error: string }}
 */
export function handleGetKey(roomId) {
    if (!isUnlocked()) {
        return { error: 'locked' }
    }

    const roomKey = getRoomKey(roomId)
    if (!roomKey) {
        return { error: 'not_found' }
    }

    return { roomKey }
}

/**
 * Handle a health check request from a page.
 * @returns {{ version: string, posture: string, unlocked: boolean }}
 */
export function handleHealthCheck() {
    return {
        version: '0.1.0',
        posture: 'green',
        unlocked: isUnlocked()
    }
}

/**
 * Handle a challenge-response request (prove extension is genuine).
 * @param {string} nonce - The challenge nonce from the page
 * @returns {Promise<{ signature: string, publicKey: string }|{ error: string }>}
 */
export async function handleChallenge(nonce) {
    if (!isUnlocked()) {
        return { error: 'locked' }
    }

    const publicKey = getPublicKey()
    if (!publicKey) {
        return { error: 'no_identity' }
    }

    const { getPrivateKey } = await import('./key-manager.js')
    const { sign } = await import('../crypto/identity-crypto.js')

    const privateKey = getPrivateKey()
    const signature = await sign(privateKey, nonce)

    return { signature, publicKey }
}
