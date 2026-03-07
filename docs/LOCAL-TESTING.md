# Local Testing Guide -- SGraph Key Vault Chrome Extension

## 1. Run Unit Tests (No Browser Required)

All crypto, storage, and key management tests run in Node.js:

```bash
# Run all tests
node tests/unit/crypto/test-vault-crypto.js
node tests/unit/crypto/test-bundle-crypto.js
node tests/unit/crypto/test-identity-crypto.js
node tests/unit/storage/test-bundle-store.js
node tests/unit/keys/test-key-manager.js
```

Or run them all at once:

```bash
for f in tests/unit/crypto/*.js tests/unit/storage/*.js tests/unit/keys/*.js; do
  echo "--- $f ---"
  node "$f" || exit 1
done
echo "All tests passed"
```

Requires **Node.js 20+** (for Web Crypto API and ES module support).

---

## 2. Load the Extension in Chrome

### Step-by-step

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (toggle in the top-right corner)
3. Click **Load unpacked**
4. Select the `extension/` directory (not the repo root -- the subfolder)
5. The extension should appear with the SGraph Key Vault icon

### Verify it loaded correctly

- Check the extension card shows **"SGraph Key Vault"** with no errors
- Click the extension icon in the toolbar -- the popup should appear
- Click **"Inspect views: service worker"** on the extension card to open DevTools for the background script

### Common issues

| Issue | Fix |
|-------|-----|
| "Service worker registration failed" | Check `manifest.json` paths match actual file locations |
| "Cannot use import statement" | Ensure `"type": "module"` is in the manifest's background config |
| CSP errors in popup | No inline scripts allowed -- all JS must be in separate `.js` files |
| Icons not showing | Verify PNG files exist at `extension/icons/icon-{16,32,48,128}.png` |

---

## 3. Test the Popup UI

1. Click the extension icon in the Chrome toolbar
2. You should see the **"Create Key Bundle"** form (first use) or the **"Unlock"** form
3. Enter a passphrase and click **Create** / **Unlock**
4. When unlocked, you'll see:
   - Green lock icon + "Unlocked" status
   - Traffic light indicator (green/amber/red)
   - Vault list (empty initially)
   - Lock button

---

## 4. Test Page Communication

The extension communicates with sgraph.ai pages via `externally_connectable`. To test locally:

### Option A: Use the service worker console

1. Go to `chrome://extensions/` and click **"Inspect views: service worker"**
2. In the DevTools console, test internal message handling:

```js
// Test health check
chrome.runtime.sendMessage({ type: 'healthCheck' }, r => console.log(r))

// Test bundle exists
chrome.runtime.sendMessage({ type: 'bundleExists' }, r => console.log(r))
```

### Option B: Test from an sgraph.ai page

If you have a local sgraph.ai page running (e.g., on `https://send.sgraph.ai`):

```js
// From the page's console (requires the extension to be installed)
chrome.runtime.sendMessage(
  'YOUR_EXTENSION_ID',  // from chrome://extensions/
  { type: 'healthCheck' },
  response => console.log(response)
)
```

### Option C: Test the content script

1. Navigate to any `*.sgraph.ai` page
2. Open DevTools and check the DOM:
   ```js
   document.documentElement.dataset.sgraphExtension
   // Should return: "active"
   ```

---

## 5. Test Key Bundle Lifecycle

Use the service worker DevTools console:

```js
// 1. Create a bundle
chrome.runtime.sendMessage(
  { type: 'createBundle', passphrase: 'test-pass-123' },
  r => console.log('Create:', r)
)

// 2. Lock it
chrome.runtime.sendMessage(
  { type: 'lockBundle' },
  r => console.log('Lock:', r)
)

// 3. Unlock it
chrome.runtime.sendMessage(
  { type: 'unlockBundle', passphrase: 'test-pass-123' },
  r => console.log('Unlock:', r)
)

// 4. List rooms
chrome.runtime.sendMessage(
  { type: 'listRooms' },
  r => console.log('Rooms:', r)
)
```

---

## 6. Validate Manifest

```bash
node -e "
  const m = require('./extension/manifest.json');
  console.log('Name:', m.name);
  console.log('Version:', m.version);
  console.log('Manifest V' + m.manifest_version);
  console.log('Service worker:', m.background.service_worker);
  console.log('Content scripts:', m.content_scripts[0].matches);
  console.log('Externally connectable:', m.externally_connectable.matches);
"
```

---

## 7. Chrome Storage Inspector

To inspect what's stored in Chrome Sync:

1. Open the service worker DevTools
2. Go to **Application** tab > **Storage** > **Extension storage**
3. Or run in the console:

```js
chrome.storage.sync.get(null, items => console.log('Sync storage:', items))
chrome.storage.local.get(null, items => console.log('Local storage:', items))
chrome.storage.session.get(null, items => console.log('Session storage:', items))
```

---

## 8. Clean Reinstall

If the extension gets into a bad state:

1. Go to `chrome://extensions/`
2. Click **Remove** on SGraph Key Vault
3. Clear any leftover storage: go to `chrome://settings/cookies/all` and search for extension data
4. Re-load the unpacked extension
