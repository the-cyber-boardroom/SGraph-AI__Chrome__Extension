/**
 * SGraph Key Vault -- Content Script
 * Injects DOM flag to signal extension presence and relays messages
 * between the page and the service worker via postMessage.
 *
 * Runs at document_start on sgraph.ai pages.
 */

// Set DOM flag so pages can detect the extension
document.documentElement.dataset.sgraphExtension = 'active'

// Relay messages from page to service worker
window.addEventListener('message', (event) => {
    // Only accept messages from the same window
    if (event.source !== window) return

    // Only handle our message type
    if (event.data?.type !== 'sg-ext') return

    const { action, ...payload } = event.data

    // Relay to service worker with the action as the message type
    chrome.runtime.sendMessage(
        { type: action, ...payload },
        (response) => {
            // Relay response back to page
            window.postMessage({
                type: 'sg-ext-response',
                requestAction: action,
                ...response
            }, '*')
        }
    )
})
