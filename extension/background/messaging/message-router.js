/**
 * SGraph Key Vault -- Message Router Module
 * Routes messages from pages (via externally_connectable) and content scripts.
 */

import { handleGetKey, handleHealthCheck, handleChallenge } from '../keys/key-provider.js'
import { createBundle, unlockBundle, lockBundle, listRooms, isUnlocked } from '../keys/key-manager.js'
import { bundleExists } from '../storage/bundle-store.js'

const ALLOWED_ORIGINS = [
    'https://send.sgraph.ai',
    'https://vault.sgraph.ai',
    'https://workspace.sgraph.ai',
    'https://extension.sgraph.ai'
]

/**
 * Check if an origin is an allowed sgraph.ai origin.
 * @param {string} origin - The sender's origin
 * @returns {boolean}
 */
export function isAllowedOrigin(origin) {
    if (!origin) return false
    return ALLOWED_ORIGINS.some(allowed => origin === allowed) ||
           /^https:\/\/[a-z0-9-]+\.sgraph\.ai$/.test(origin)
}

/**
 * Register all message listeners for the extension.
 */
export function registerMessageListeners() {
    // Handle messages from pages via externally_connectable
    chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
        if (!isAllowedOrigin(sender.origin)) {
            sendResponse({ error: 'origin_rejected' })
            return false
        }

        handleMessage(message, sender).then(sendResponse)
        return true // keep channel open for async response
    })

    // Handle messages from content scripts and popup/options pages
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        // Messages from popup/options pages (no tab)
        if (!sender.tab) {
            handleInternalMessage(message).then(sendResponse)
            return true
        }

        // Messages from content scripts -- validate origin
        const url = new URL(sender.tab.url)
        if (!isAllowedOrigin(url.origin)) return false

        handleMessage(message, sender).then(sendResponse)
        return true
    })
}

/**
 * Route a message to the appropriate handler.
 * @param {Object} message - The message object
 * @param {Object} sender - The sender info
 * @returns {Promise<Object>} Response object
 */
async function handleMessage(message, sender) {
    if (!message?.type) {
        return { error: 'invalid_message' }
    }

    switch (message.type) {
        case 'healthCheck':
            return handleHealthCheck()

        case 'getKey':
            if (!message.roomId) return { error: 'missing_roomId' }
            return handleGetKey(message.roomId)

        case 'challenge':
            if (!message.nonce) return { error: 'missing_nonce' }
            return handleChallenge(message.nonce)

        default:
            return { error: 'unknown_message_type' }
    }
}

/**
 * Handle messages from the popup and options pages (internal).
 * @param {Object} message - The message object
 * @returns {Promise<Object>} Response object
 */
async function handleInternalMessage(message) {
    if (!message?.type) {
        return { error: 'invalid_message' }
    }

    switch (message.type) {
        case 'healthCheck':
            return handleHealthCheck()

        case 'bundleExists': {
            const exists = await bundleExists()
            return { exists }
        }

        case 'createBundle': {
            if (!message.passphrase) return { error: 'missing_passphrase' }
            try {
                await createBundle(message.passphrase)
                return { success: true }
            } catch (err) {
                return { error: err.message }
            }
        }

        case 'unlockBundle': {
            if (!message.passphrase) return { error: 'missing_passphrase' }
            try {
                await unlockBundle(message.passphrase)
                return { success: true }
            } catch (err) {
                return { error: 'Invalid passphrase or corrupted bundle' }
            }
        }

        case 'lockBundle':
            lockBundle()
            return { success: true }

        case 'listRooms':
            return { rooms: listRooms() }

        case 'getKey':
            if (!message.roomId) return { error: 'missing_roomId' }
            return handleGetKey(message.roomId)

        case 'challenge':
            if (!message.nonce) return { error: 'missing_nonce' }
            return handleChallenge(message.nonce)

        default:
            return { error: 'unknown_message_type' }
    }
}
