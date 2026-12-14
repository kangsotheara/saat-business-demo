# Demo development

The demo source and build are public. Use fictional data and public documentation only. Keep credentials, real records, private URLs, internal identifiers and deployment details out of the repository and generated assets.

- Treat `saat-business-super/main` as the development reference. Sync the same reviewed tree to `saat-business-demo/source` and build the demo’s `main` from that exact source commit. Keep private history, staff names, messages and internal links out of the public mirror.
- Keep the product name SAAT Business. Preserve the two originals in `brand/`. Use the dark artwork for installation and the light artwork on white via `BrandLogo`. Check sign-in, the Home header, Profile and the isolated trial after brand changes.
- Read README.md, PRODUCTION_HANDOFF.md and API_INTEGRATION.md on this branch. Edit the source project, not generated bundles. Preserve branches and history. Do not publish a build without a specific request.
- Identify intended user outcome, affected routes, market and role. Summarize what changed and what remains unchanged. Keep exploratory changes separate from implementation decisions.
- Run npm ci, npm test and npm run build on the source project. Report actual results and skipped steps. Test the affected route in normal and isolated trial mode when available.
- When authorized to publish, record the exact source and generated build commits and evidence that the artifact came from that source. Provide the information privately to the product owner. The public preview by itself does not authorize any production work.

Build receipts are created by npm run build. Verify the source is non-null and the output hashes match before publishing. Never place internal handoff data here.
