# BRIEF_PACK -- SGraph Key Vault Chrome Extension

**Version:** v0.1.0
**Last updated:** 2026-03-05
**Maintained by:** Librarian

---

## 1. Project Overview

**SGraph Key Vault** is a Chrome extension (Manifest V3) that turns key management into a background service for the SGraph ecosystem.

- Stores an encrypted key bundle in Chrome Sync (useless without the user's passphrase)
- Automatically provides vault/room keys to sgraph.ai pages via `externally_connectable`
- Assesses browser security posture (traffic light: green/amber/red)
- Enables cross-device 2FA via encrypted blob relay through SG/Send API
- Preserves zero-knowledge -- the SG/Send server never sees keys or passphrases

**Architecture:** Service worker (all crypto + key management) -> externally_connectable -> sgraph.ai pages. Content script provides DOM flag + postMessage fallback relay.

---

## 2. Architecture Decisions

| # | Decision | Source | Date |
|---|----------|--------|------|
| D1 | Separate repo for the extension | Human decision | 2026-03-04 |
| D2 | Manifest V3 | v0.11.1 brief Part 1 | 2026-03-04 |
| D3 | Service worker for all crypto | v0.11.1 brief Part 1 | 2026-03-04 |
| D4 | `externally_connectable` as primary page API | v0.11.1 brief Part 5 | 2026-03-04 |
| D5 | PBKDF2 for MVP (Argon2id later) | v0.11.1 brief Part 1 | 2026-03-04 |
| D6 | Ed25519 for identity | v0.11.1 brief Part 1 | 2026-03-04 |
| D7 | Chrome Sync for cross-device | v0.11.1 brief Part 1 | 2026-03-04 |
| D8 | Publish unlisted early | v0.11.1 brief Part 9 | 2026-03-04 |
| D9 | Traffic light model | v0.11.1 brief Part 2 | 2026-03-04 |
| D10 | Corporate branded = config variants | v0.11.1 brief Part 10 | 2026-03-04 |
| D11 | `chrome.storage.session` for unlock token | v0.11.1 brief Part 1 | 2026-03-04 |
| D12 | extension.sgraph.ai for management UI | v0.11.1 brief Part 8 | 2026-03-04 |

---

## 3. Team Roles

| Role | Scope | Directory |
|------|-------|-----------|
| **Architect** | Extension architecture, crypto design, message protocol | `team/explorer/architect/` |
| **Dev** | Service worker modules, popup UI, content scripts | `team/explorer/dev/` |
| **QA** | Crypto interop testing, browser testing | `team/explorer/qa/` |
| **AppSec** | Key isolation, CSP, origin validation, threat model | `team/explorer/appsec/` |
| **DevOps** | CI/CD, Chrome Web Store publishing | `team/explorer/devops/` |
| **Librarian** | BRIEF_PACK.md, reality document | `team/explorer/librarian/` |
| **Historian** | Decision tracking, session history | `team/explorer/historian/` |

---

## 4. Coding Conventions

- **Language:** Vanilla JavaScript (ES modules)
- **No frameworks:** No React, Vue, Svelte, etc.
- **No build step:** Every file deployable as-is
- **Named exports only:** No default exports
- **JSDoc:** On every exported function
- **No localStorage:** Chrome storage APIs only (`chrome.storage.sync`, `.session`, `.local`)
- **No eval(), no new Function():** Ever
- **No inline scripts:** CSP prevents
- **Service worker modules:** `"type": "module"` in manifest
- **Crypto:** Web Crypto API only (AES-256-GCM, PBKDF2, Ed25519)

---

## 5. Repo Structure

```
sgraph_ai__chrome_extension/
+-- .claude/CLAUDE.md                    # Main agent guidance
+-- .claude/explorer/CLAUDE.md           # Explorer team instructions
+-- extension/
|   +-- manifest.json                    # Manifest V3
|   +-- version                          # v0.1.0
|   +-- background/
|   |   +-- service-worker.js            # Main entry point
|   |   +-- crypto/
|   |   |   +-- vault-crypto.js          # Vault key derivation (interop)
|   |   |   +-- bundle-crypto.js         # Bundle encrypt/decrypt
|   |   |   +-- identity-crypto.js       # Ed25519
|   |   +-- storage/
|   |   |   +-- bundle-store.js          # Chrome Sync CRUD
|   |   +-- keys/
|   |   |   +-- key-manager.js           # Unlock/lock/add/remove
|   |   |   +-- key-provider.js          # Handle page key requests
|   |   +-- messaging/
|   |       +-- message-router.js        # Route external messages
|   +-- content/
|   |   +-- content-script.js            # DOM flag + postMessage relay
|   +-- popup/
|   |   +-- popup.html, popup.js, popup.css
|   +-- options/
|   |   +-- options.html, options.js, options.css
|   +-- icons/
+-- tests/
|   +-- unit/crypto/
|   +-- unit/storage/
|   +-- unit/keys/
|   +-- reference/                       # Copies of SGVaultCrypto + SendCrypto for interop tests
+-- briefs/BRIEF_PACK.md                 # This file
+-- team/explorer/{role}/                # 7 roles
```

---

## 6. Module Registry

| Module | Path | Status | Tests |
|--------|------|--------|-------|
| vault-crypto.js | `extension/background/crypto/` | Implemented | test-vault-crypto.js |
| bundle-crypto.js | `extension/background/crypto/` | Implemented | test-bundle-crypto.js |
| identity-crypto.js | `extension/background/crypto/` | Implemented | test-identity-crypto.js |
| bundle-store.js | `extension/background/storage/` | Implemented | test-bundle-store.js |
| key-manager.js | `extension/background/keys/` | Implemented | test-key-manager.js |
| key-provider.js | `extension/background/keys/` | Implemented | -- |
| message-router.js | `extension/background/messaging/` | Implemented | -- |
| content-script.js | `extension/content/` | Implemented | -- |
| service-worker.js | `extension/background/` | Implemented | -- |

---

## 7. Message Protocol

### Via `externally_connectable`

| Type | Direction | Request | Response |
|------|-----------|---------|----------|
| `healthCheck` | Page -> Extension | `{ type: 'healthCheck' }` | `{ version, posture, unlocked }` |
| `getKey` | Page -> Extension | `{ type: 'getKey', roomId }` | `{ roomKey }` or `{ error: 'locked' }` |
| `challenge` | Page -> Extension | `{ type: 'challenge', nonce }` | `{ signature, publicKey }` |

### Via Content Script (fallback)

| Type | Direction | Format |
|------|-----------|--------|
| `sg-ext` | Page -> Content Script | `window.postMessage({ type: 'sg-ext', action, ... })` |
| `sg-ext-response` | Content Script -> Page | `window.postMessage({ type: 'sg-ext-response', ... })` |

---

## 8. Current Briefs

| Brief | Location |
|-------|----------|
| Source brief (full 11-part) | SG/Send main repo: `team/humans/dinis_cruz/briefs/03/04/v0.11.1__dev-brief__chrome-extension-key-vault.md` |
| Dev pack | SG/Send main repo: `library/sgraph-send/dev_packs/v0.11.12__chrome-extension-key-vault/` |

---

## 9. Deployment Instructions

### Local Development

```bash
# 1. Clone this repo
git clone <repo-url> sgraph_ai__chrome_extension
cd sgraph_ai__chrome_extension

# 2. Load as unpacked extension
# Open chrome://extensions/
# Enable "Developer mode"
# Click "Load unpacked" -> select the extension/ directory

# 3. Run tests (Node.js with Web Crypto)
node tests/unit/crypto/test-vault-crypto.js
node tests/unit/crypto/test-bundle-crypto.js
node tests/unit/crypto/test-identity-crypto.js
```

### Chrome Web Store

- Status: NOT YET PUBLISHED
- Extension ID: NOT YET LOCKED
- Listing: Unlisted (initially)

---

## 10. Bootstrap Script

```bash
# Clone reference repo (read-only)
git clone https://github.com/the-cyber-boardroom/SGraph-AI__App__Send.git /tmp/sgraph-send-ref

# Clone this repo
git clone <repo-url> sgraph_ai__chrome_extension
cd sgraph_ai__chrome_extension

# Load extension in Chrome
# chrome://extensions/ -> Developer mode -> Load unpacked -> extension/

# Run crypto interop tests
node tests/unit/crypto/test-vault-crypto.js

# Verify extension health check (from sgraph.ai page console)
# chrome.runtime.sendMessage(EXTENSION_ID, { type: 'healthCheck' }, console.log)
```
