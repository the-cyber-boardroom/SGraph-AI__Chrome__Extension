/**
 * SGraph Key Vault -- Key Manager Tests
 *
 * Tests bundle creation, unlock, lock, and room key management.
 * Uses mock chrome.storage.sync.
 *
 * Run: node tests/unit/keys/test-key-manager.js
 */

// Mock chrome.storage.sync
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

const {
    isUnlocked, getBundle, createBundle, unlockBundle, lockBundle,
    addRoom, removeRoom, getRoomKey, listRooms, getPublicKey
} = await import('../../../extension/background/keys/key-manager.js')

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

console.log('\n=== Key Manager tests ===')

{
    // Initially locked
    assertEqual(isUnlocked(), false, 'Initially locked')
    assertEqual(getBundle(), null, 'No bundle when locked')
    assertEqual(getPublicKey(), null, 'No public key when locked')
    assertEqual(getRoomKey('room1'), null, 'No room key when locked')
    assertEqual(listRooms().length, 0, 'Empty room list when locked')
}

{
    // Create bundle
    const bundle = await createBundle('test-passphrase-123')
    assertEqual(isUnlocked(), true, 'Unlocked after create')
    assertEqual(bundle.version, 1, 'Bundle version is 1')
    assert(typeof bundle.identityKeys.publicKey === 'string', 'Has public key')
    assert(typeof bundle.identityKeys.privateKey === 'string', 'Has private key')
    assertEqual(Object.keys(bundle.rooms).length, 0, 'No rooms initially')

    const pubKey = getPublicKey()
    assert(typeof pubKey === 'string' && pubKey.length > 0, 'getPublicKey returns key when unlocked')
}

{
    // Add rooms
    await addRoom('vault_1', 'my-pass:a1b2c3d4', 'Test Vault')
    await addRoom('vault_2', 'other-pass:deadbeef', 'Another Vault')

    const rooms = listRooms()
    assertEqual(rooms.length, 2, 'Two rooms listed')
    assert(rooms.some(r => r.roomId === 'vault_1'), 'vault_1 in list')
    assert(rooms.some(r => r.roomId === 'vault_2'), 'vault_2 in list')

    assertEqual(getRoomKey('vault_1'), 'my-pass:a1b2c3d4', 'Room key for vault_1')
    assertEqual(getRoomKey('vault_2'), 'other-pass:deadbeef', 'Room key for vault_2')
    assertEqual(getRoomKey('nonexistent'), null, 'Null for unknown room')
}

{
    // Remove room
    await removeRoom('vault_2')
    const rooms = listRooms()
    assertEqual(rooms.length, 1, 'One room after removal')
    assertEqual(getRoomKey('vault_2'), null, 'Removed room returns null')
}

{
    // Lock
    lockBundle()
    assertEqual(isUnlocked(), false, 'Locked after lockBundle')
    assertEqual(getBundle(), null, 'No bundle after lock')
    assertEqual(getRoomKey('vault_1'), null, 'No room key after lock')
    assertEqual(getPublicKey(), null, 'No public key after lock')
}

{
    // Unlock with correct passphrase
    const bundle = await unlockBundle('test-passphrase-123')
    assertEqual(isUnlocked(), true, 'Unlocked with correct passphrase')
    assertEqual(Object.keys(bundle.rooms).length, 1, 'One room preserved after unlock')
    assertEqual(getRoomKey('vault_1'), 'my-pass:a1b2c3d4', 'Room key preserved after unlock')
}

{
    // Lock again and try wrong passphrase
    lockBundle()
    let threw = false
    try { await unlockBundle('wrong-passphrase') } catch { threw = true }
    assert(threw, 'Wrong passphrase throws')
    assertEqual(isUnlocked(), false, 'Still locked after wrong passphrase')
}

// --- Summary ---

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`)
if (failed > 0) process.exit(1)
