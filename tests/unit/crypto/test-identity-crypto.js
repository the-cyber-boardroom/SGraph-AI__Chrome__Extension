/**
 * SGraph Key Vault -- Identity Crypto Tests
 *
 * Verifies Ed25519 key generation, signing, and verification.
 *
 * Run: node tests/unit/crypto/test-identity-crypto.js
 * Requires: Node.js 20+ (Web Crypto API with Ed25519 support)
 */

import { generateIdentityKeys, sign, verify } from '../../../extension/background/crypto/identity-crypto.js'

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

// --- generateIdentityKeys tests ---

console.log('\n=== generateIdentityKeys tests ===')

{
    const keys = await generateIdentityKeys()
    assert(typeof keys.publicKey === 'string', 'Public key is string (base64url)')
    assert(typeof keys.privateKey === 'string', 'Private key is string (base64url)')
    assert(keys.publicKey.length > 0, 'Public key is non-empty')
    assert(keys.privateKey.length > 0, 'Private key is non-empty')

    // Two key pairs should be different
    const keys2 = await generateIdentityKeys()
    assert(keys.publicKey !== keys2.publicKey, 'Two key pairs have different public keys')
    assert(keys.privateKey !== keys2.privateKey, 'Two key pairs have different private keys')
}

// --- sign and verify tests ---

console.log('\n=== sign and verify tests ===')

{
    const keys = await generateIdentityKeys()
    const message = 'Hello, SGraph!'

    const signature = await sign(keys.privateKey, message)
    assert(typeof signature === 'string', 'Signature is string (base64url)')
    assert(signature.length > 0, 'Signature is non-empty')

    const valid = await verify(keys.publicKey, signature, message)
    assert(valid === true, 'Valid signature verifies correctly')

    // Wrong message
    const invalid = await verify(keys.publicKey, signature, 'Wrong message')
    assert(invalid === false, 'Wrong message fails verification')
}

{
    // Sign with one key, verify with another (should fail)
    const keys1 = await generateIdentityKeys()
    const keys2 = await generateIdentityKeys()
    const message = 'test message'

    const signature = await sign(keys1.privateKey, message)
    const valid = await verify(keys2.publicKey, signature, message)
    assert(valid === false, 'Wrong public key fails verification')
}

{
    // Sign binary data
    const keys = await generateIdentityKeys()
    const data = new Uint8Array([1, 2, 3, 4, 5])

    const signature = await sign(keys.privateKey, data)
    const valid = await verify(keys.publicKey, signature, data)
    assert(valid === true, 'Binary data sign/verify works')
}

{
    // Deterministic signing (Ed25519 is deterministic)
    const keys = await generateIdentityKeys()
    const message = 'deterministic test'

    const sig1 = await sign(keys.privateKey, message)
    const sig2 = await sign(keys.privateKey, message)
    assert(sig1 === sig2, 'Ed25519 signing is deterministic')
}

{
    // Challenge-response simulation
    const keys = await generateIdentityKeys()
    const nonce = crypto.getRandomValues(new Uint8Array(32))
    const nonceStr = Array.from(nonce).map(b => b.toString(16).padStart(2, '0')).join('')

    const signature = await sign(keys.privateKey, nonceStr)
    const valid = await verify(keys.publicKey, signature, nonceStr)
    assert(valid === true, 'Challenge-response with random nonce works')
}

// --- Summary ---

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`)
if (failed > 0) process.exit(1)
