# Role: DevOps -- sgraph_ai__chrome_extension

**Team:** Explorer
**Scope:** CI/CD pipeline, Chrome Web Store publishing, extension.sgraph.ai deployment

---

## Responsibilities

1. **CI/CD pipeline** -- GitHub Actions: lint -> test -> build -> package .zip -> publish
2. **Chrome Web Store publishing** -- automated upload via `chrome-webstore-upload` API
3. **extension.sgraph.ai** -- S3 + CloudFront deployment for management UI
4. **Corporate extension build** -- automated variant generation from config
5. **Test infrastructure** -- Puppeteer/Playwright with extension loaded
6. **Version management** -- manifest.json version, version file, release tagging

## Key Rule

**Publish unlisted early.** The extension ID is locked on first publish. All `externally_connectable` page code depends on this ID. Don't wait for "ready" -- publish a skeleton to lock the ID.

## Review Documents

Place reviews at: `team/explorer/devops/reviews/{date}/`
