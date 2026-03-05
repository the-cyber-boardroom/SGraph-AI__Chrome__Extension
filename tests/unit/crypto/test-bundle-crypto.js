/**
 * SGraph Key Vault -- Bundle Crypto Tests
 *
 * Verifies encrypt/decrypt round-trip for key bundles.
 *
 * Run: node tests/unit/crypto/test-bundle-crypto.js
 * Requires: Node.js 20+ (Web Crypto API available globally)
 */

import {
    generateSalt, deriveMasterKey, encryptBundle, decryptBundle,
    createEmptyBundle, bufferToBase64Url, base64UrlToBuffer
} from '../../../extension/background/crypto/bundle-crypto.js'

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

// --- generateSalt tests ---

console.log('\n=== generateSalt tests ===')

{
    const salt = generateSalt()
    assertEqual(salt.length, 32, 'Salt is 32 bytes')
    assert(salt instanceof Uint8Array, 'Salt is Uint8Array')

    const salt2 = generateSalt()
    assert(bufferToBase64Url(salt) !== bufferToBase64Url(salt2), 'Two salts are different')
}

// --- deriveMasterKey tests ---

console.log('\n=== deriveMasterKey tests ===')

{
    const salt = generateSalt()
    const key = await deriveMasterKey('test-passphrase', salt)
    assert(key instanceof CryptoKey, 'deriveMasterKey returns CryptoKey')
    assertEqual(key.algorithm.name, 'AES-GCM', 'Key algorithm is AES-GCM')
}

{
    // Deterministic with same salt
    const salt = generateSalt()
    const key1 = await deriveMasterKey('same-pass', salt)
    const key2 = await deriveMasterKey('same-pass', salt)
    // Can't directly compare CryptoKeys, but we can encrypt with one and decrypt with the other
    const nonce = crypto.getRandomValues(new Uint8Array(12))
    const data = new TextEncoder().encode('test data')
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key1, data)
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key2, encrypted)
    assertEqual(new TextDecoder().decode(decrypted), 'test data', 'Same passphrase+salt produces interchangeable keys')
}

{
    // Different passphrase = different key
    const salt = generateSalt()
    const key1 = await deriveMasterKey('pass-1', salt)
    const key2 = await deriveMasterKey('pass-2', salt)
    const nonce = crypto.getRandomValues(new Uint8Array(12))
    const data = new TextEncoder().encode('test data')
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key1, data)
    let threw = false
    try { await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key2, encrypted) } catch { threw = true }
    assert(threw, 'Different passphrase cannot decrypt')
}

// --- encryptBundle / decryptBundle round-trip ---

console.log('\n=== encrypt/decrypt round-trip tests ===')

{
    const identityKeys = { publicKey: 'test-pub', privateKey: 'test-priv' }
    const bundle = createEmptyBundle(identityKeys)
    bundle.rooms['room1'] = { roomKey: 'pass:12345678', name: 'Test Vault', lastUsedAt: new Date().toISOString() }

    const salt = generateSalt()
    const masterKey = await deriveMasterKey('my-passphrase', salt)
    const encrypted = await encryptBundle(masterKey, salt, JSON.stringify(bundle))

    assertEqual(encrypted.version, 1, 'Ciphertext version is 1')
    assertEqual(encrypted.kdfParams.algo, 'PBKDF2', 'KDF algo is PBKDF2')
    assertEqual(encrypted.kdfParams.iterations, 600000, 'KDF iterations is 600000')
    assertEqual(encrypted.kdfParams.hash, 'SHA-256', 'KDF hash is SHA-256')
    assert(typeof encrypted.salt === 'string', 'Salt is base64url string')
    assert(typeof encrypted.nonce === 'string', 'Nonce is base64url string')
    assert(typeof encrypted.ciphertext === 'string', 'Ciphertext is base64url string')

    const decrypted = await decryptBundle(masterKey, encrypted)
    assertEqual(decrypted.version, 1, 'Decrypted version matches')
    assertEqual(decrypted.identityKeys.publicKey, 'test-pub', 'Identity public key preserved')
    assertEqual(decrypted.identityKeys.privateKey, 'test-priv', 'Identity private key preserved')
    assertEqual(decrypted.rooms.room1.roomKey, 'pass:12345678', 'Room key preserved')
    assertEqual(decrypted.rooms.room1.name, 'Test Vault', 'Room name preserved')
}

{
    // Wrong passphrase fails
    const salt = generateSalt()
    const key1 = await deriveMasterKey('correct-pass', salt)
    const key2 = await deriveMasterKey('wrong-pass', generateSalt())
    const encrypted = await encryptBundle(key1, salt, JSON.stringify({ test: true }))

    let threw = false
    try { await decryptBundle(key2, encrypted) } catch { threw = true }
    assert(threw, 'Wrong passphrase fails to decrypt')
}

{
    // Large bundle with many rooms
    const identityKeys = { publicKey: 'pub', privateKey: 'priv' }
    const bundle = createEmptyBundle(identityKeys)
    for (let i = 0; i < 100; i++) {
        bundle.rooms[`room_${i}`] = {
            roomKey: `passphrase-${i}:${i.toString(16).padStart(8, '0')}`,
            name: `Vault ${i}`,
            lastUsedAt: new Date().toISOString()
        }
    }

    const salt = generateSalt()
    const masterKey = await deriveMasterKey('big-bundle', salt)
    const encrypted = await encryptBundle(masterKey, salt, JSON.stringify(bundle))
    const decrypted = await decryptBundle(masterKey, encrypted)

    assertEqual(Object.keys(decrypted.rooms).length, 100, 'Large bundle: 100 rooms preserved')
    assertEqual(decrypted.rooms.room_50.name, 'Vault 50', 'Large bundle: specific room preserved')
}

// --- base64url round-trip ---

console.log('\n=== base64url round-trip tests ===')

{
    const original = new Uint8Array([0, 1, 2, 255, 128, 64])
    const encoded = bufferToBase64Url(original)
    const decoded = base64UrlToBuffer(encoded)
    assert(original.length === decoded.length, 'base64url: length preserved')
    assert(original.every((v, i) => v === decoded[i]), 'base64url: bytes preserved')
}

{
    // No padding chars in output
    const data = new Uint8Array([1, 2, 3])
    const encoded = bufferToBase64Url(data)
    assert(!encoded.includes('='), 'base64url: no padding chars')
    assert(!encoded.includes('+'), 'base64url: no plus chars')
    assert(!encoded.includes('/'), 'base64url: no slash chars')
}

// --- createEmptyBundle tests ---

console.log('\n=== createEmptyBundle tests ===')

{
    const bundle = createEmptyBundle({ publicKey: 'pk', privateKey: 'sk' })
    assertEqual(bundle.version, 1, 'Bundle version is 1')
    assert(typeof bundle.createdAt === 'string', 'createdAt is string')
    assert(typeof bundle.updatedAt === 'string', 'updatedAt is string')
    assertEqual(bundle.identityKeys.publicKey, 'pk', 'Public key set')
    assertEqual(bundle.identityKeys.privateKey, 'sk', 'Private key set')
    assertEqual(Object.keys(bundle.rooms).length, 0, 'Rooms empty initially')
}

// --- Summary ---

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`)
if (failed > 0) process.exit(1)
