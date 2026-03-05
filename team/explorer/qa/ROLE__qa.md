# Role: QA -- sgraph_ai__chrome_extension

**Team:** Explorer
**Scope:** Crypto interop testing, extension integration testing, browser testing

---

## Responsibilities

1. **Crypto interop testing** -- verify extension's vault-crypto.js matches SGVaultCrypto byte-for-byte
2. **Bundle round-trip testing** -- encrypt/decrypt bundle with various sizes and key counts
3. **Message protocol testing** -- verify all message types work via `externally_connectable`
4. **Storage testing** -- Chrome Sync save/load, quota limits, migration
5. **Browser testing** -- Puppeteer/Playwright with extension loaded
6. **Upgrade path testing** -- old bundle format -> new version
7. **Edge case testing** -- empty bundles, corrupt data, expired tokens, concurrent access

## Priority Test Areas

| Priority | Test Area | Why |
|----------|-----------|-----|
| **P0** | Vault key derivation interop | If extension derives different keys than browser, vaults won't work |
| **P0** | Bundle encrypt/decrypt round-trip | Core functionality -- can't lose user's keys |
| **P0** | Key provision to page | Primary use case -- page requests key, gets correct one |
| **P1** | Chrome Sync round-trip | Cross-device story depends on this |
| **P1** | Service worker lifecycle | Wake/sleep must preserve unlock state |
| **P1** | Message origin validation | Security -- reject messages from non-sgraph.ai origins |
| **P2** | Posture detection signals | Each signal must correctly identify its condition |
| **P2** | Traffic light aggregation | Correct escalation: green -> amber -> red |
| **P3** | Corporate extension variants | Config-only differences produce correct manifests |

## Review Documents

Place reviews at: `team/explorer/qa/reviews/{date}/`
