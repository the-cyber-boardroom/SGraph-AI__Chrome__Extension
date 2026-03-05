/**
 * SGraph Key Vault -- Service Worker Entry Point
 * Registers all modules and handles extension lifecycle.
 */

import { registerMessageListeners } from './messaging/message-router.js'
import { isUnlocked }               from './keys/key-manager.js'

// Register message handlers for externally_connectable and content script relay
registerMessageListeners()

// Update badge based on lock state
async function updateBadge() {
    const color = isUnlocked() ? '#2e7d32' : '#757575'
    const text  = isUnlocked() ? '' : 'L'

    await chrome.action.setBadgeBackgroundColor({ color })
    await chrome.action.setBadgeText({ text })
}

// Update badge on install and startup
chrome.runtime.onInstalled.addListener(() => {
    updateBadge()
})

chrome.runtime.onStartup.addListener(() => {
    updateBadge()
})

// Export for popup and other internal consumers
globalThis.__sgraphKeyVault = {
    updateBadge
}
