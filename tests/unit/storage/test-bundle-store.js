/**
 * SGraph Key Vault -- Bundle Store Tests
 *
 * Tests Chrome Sync CRUD with a mock chrome.storage.sync API.
 *
 * Run: node tests/unit/storage/test-bundle-store.js
 */

// Mock chrome.storage.sync for Node.js testing
const storage = {}

globalThis.chrome = {
    storage: {
        sync: {
            get(key, callback) {
                const result = {}
                if (typeof key === 'string') {
                    if (storage[key] !== undefined) result[key] = storage[key]
                }
                callback(result)
            },
            set(items, callback) {
                Object.assign(storage, items)
                callback()
            },
            remove(key, callback) {
                delete storage[key]
                callback()
            }
        }
    },
    runtime: {
        lastError: null
    }
}

const { saveBundle, loadBundle, deleteBundle, bundleExists } = await import('../../../extension/background/storage/bundle-store.js')

let passed = 0
let failed = 0

function assert(condition, message) {
    if (condition) {
        passed++
        console.log(`  PASS: ${message}`)
    } else {
        failed++
        console.error(`  FAIL: ${message}`)
    }
}

function assertEqual(actual, expected, message) {
    assert(actual === expected, `${message} (expected: ${expected}, got: ${actual})`)
}

// --- Tests ---

console.log('\n=== Bundle Store tests ===')

{
    // Initially empty
    const bundle = await loadBundle()
    assertEqual(bundle, null, 'No bundle initially')

    const exists = await bundleExists()
    assertEqual(exists, false, 'bundleExists returns false initially')
}

{
    // Save and load
    const testBundle = {
        version: 1,
        salt: 'test-salt',
        kdfParams: { algo: 'PBKDF2', iterations: 600000, hash: 'SHA-256' },
        nonce: 'test-nonce',
        ciphertext: 'test-ciphertext'
    }

    await saveBundle(testBundle)
    const loaded = await loadBundle()
    assertEqual(loaded.version, 1, 'Loaded version matches')
    assertEqual(loaded.salt, 'test-salt', 'Loaded salt matches')
    assertEqual(loaded.ciphertext, 'test-ciphertext', 'Loaded ciphertext matches')

    const exists = await bundleExists()
    assertEqual(exists, true, 'bundleExists returns true after save')
}

{
    // Overwrite
    await saveBundle({ version: 2, ciphertext: 'updated' })
    const loaded = await loadBundle()
    assertEqual(loaded.version, 2, 'Overwritten version matches')
    assertEqual(loaded.ciphertext, 'updated', 'Overwritten ciphertext matches')
}

{
    // Delete
    await deleteBundle()
    const loaded = await loadBundle()
    assertEqual(loaded, null, 'Bundle is null after delete')

    const exists = await bundleExists()
    assertEqual(exists, false, 'bundleExists returns false after delete')
}

// --- Summary ---

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`)
if (failed > 0) process.exit(1)
