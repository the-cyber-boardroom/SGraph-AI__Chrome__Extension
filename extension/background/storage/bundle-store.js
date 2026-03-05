/**
 * SGraph Key Vault -- Bundle Store Module
 * CRUD operations for encrypted key bundle in Chrome Sync storage.
 */

const STORAGE_KEY = 'sgraph_key_bundle_v1'

/**
 * Save an encrypted bundle to Chrome Sync storage.
 * @param {Object} ciphertextObj - The encrypted bundle object
 * @returns {Promise<void>}
 */
export async function saveBundle(ciphertextObj) {
    return new Promise((resolve, reject) => {
        chrome.storage.sync.set({ [STORAGE_KEY]: ciphertextObj }, () => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message))
            } else {
                resolve()
            }
        })
    })
}

/**
 * Load an encrypted bundle from Chrome Sync storage.
 * @returns {Promise<Object|null>} The encrypted bundle object, or null if none exists
 */
export async function loadBundle() {
    return new Promise((resolve, reject) => {
        chrome.storage.sync.get(STORAGE_KEY, (result) => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message))
            } else {
                resolve(result[STORAGE_KEY] || null)
            }
        })
    })
}

/**
 * Delete the encrypted bundle from Chrome Sync storage.
 * @returns {Promise<void>}
 */
export async function deleteBundle() {
    return new Promise((resolve, reject) => {
        chrome.storage.sync.remove(STORAGE_KEY, () => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message))
            } else {
                resolve()
            }
        })
    })
}

/**
 * Check if an encrypted bundle exists in Chrome Sync storage.
 * @returns {Promise<boolean>}
 */
export async function bundleExists() {
    const bundle = await loadBundle()
    return bundle !== null
}
