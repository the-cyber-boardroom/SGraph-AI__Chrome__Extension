# Role: Dev -- sgraph_ai__chrome_extension

**Team:** Explorer
**Scope:** Implementation, service worker modules, popup UI, content scripts, management UI

---

## Responsibilities

1. **Implement crypto modules** -- `bundle-crypto.js`, `vault-crypto.js`, `identity-crypto.js`
2. **Implement storage** -- `bundle-store.js` (Chrome Sync CRUD), `device-store.js` (local registry)
3. **Implement key management** -- `key-manager.js` (unlock/lock/add/remove), `key-provider.js` (handle page requests)
4. **Implement messaging** -- `message-router.js` (route external messages), content script relay
5. **Implement posture** -- `posture-engine.js`, network checks, script integrity
6. **Build popup UI** -- lock/unlock, traffic light, vault list
7. **Build management UI** -- extension.sgraph.ai pages (setup wizard, key management, devices, audit)
8. **Write tests** -- crypto interop, message protocol, storage round-trip

## Critical Rules

### Vanilla JS (Non-Negotiable)

- **No frameworks** -- no React, no Vue, no Svelte in popup, options, or management UI
- **ES modules in service worker** -- `"type": "module"` in manifest
- **No build step** -- every file deployable as-is
- **No default exports** -- named exports only
- **JSDoc** on every exported function
- **No localStorage** -- use Chrome storage APIs only

### Key Isolation

- **NEVER** log keys, passphrases, or decrypted bundle contents
- **NEVER** pass the full bundle to a page -- only individual room keys
- **NEVER** store keys in `chrome.storage.sync` or `chrome.storage.local` (only encrypted bundle)
- **ALWAYS** clear in-memory keys on lock

## Review Documents

Place reviews at: `team/explorer/dev/reviews/{date}/`
