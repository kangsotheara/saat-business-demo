# SAAT Business Mobile
The mobile-width React and TypeScript prototype for SAAT machine owners. The live demo uses fictional transactions, accounts, locations, and machine telemetry. Use it to review the design and agree on behavior before implementing the corresponding Flutter workflows.

### Review the prototype

- `npm ci` installs the locked dependencies.
- `npm run dev` opens the development server.
- `npm test` runs business-logic tests with Node.js 22 or later.
- `npm run build` checks TypeScript and produces the static release in `dist/`.
- `node tools/standalone.mjs /path/to/preview.html` builds a browser-openable HTML file with embedded assets.
- GitHub Pages serves the static release from the repository's `main` branch. Copy the contents of `dist/` to that branch when publishing. Hash routes support refresh and direct navigation on a static host.

### Review version 1.2.0

For a clean walkthrough, [open a temporary English demo](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH&lang=en). Reloading resets its sample activity. The same option in Developer Preview opens the selected country and language. The standard build uses browser storage. For a phone home-screen launch use the normal Pages URL. The manifest and icons are bundled. The online version requires a connection.

1. Select KH, VN or LA in the top bar. The sliders open the existing developer preview. Profile contains language settings. Switching markets preserves separate activity and returns from detail pages to Home.
2. On Home, select a day in the chart. Tap the amount for that day's report or the count to see the receipts. All markets use the local UTC+07:00 business clock. The current period compares with the same number of preceding days through the same local minute on the final day.
3. Open Needs attention. Review offline machines, filter dates within seven days, recorded empty stock, existing flags and active service requests. Use the ticket link to follow a case. Managers can open a prefilled service request. Viewers see status only. Machine search, role, location, list/map, pagination and receipt filters follow the browser history entry.
4. In Reports, open a machine type, location or ranked drink to see matching transactions. Compare cash and digital earnings with Wallet. Wallet receipts and settlement rows display the owner's digital share, while business receipts show gross sales. The backend must enforce access and supply the actual settlement ledger.
5. In Order supplies, add an item and choose a sample pin and phone. Simulate payment on the preview QR screen. Before confirmation, moving to a different fee zone resets the simulated payment. Use Dispatch staff preview to advance through confirmation, shipping and delivery, with optional fictional photo proof. Reorder into the current cart using today's catalog prices. The provider and staff transitions are local simulations. No real payment, refund or dispatch is made.

### Demo behavior

- Cambodia and Vietnam open Reports from the main navigation. Cambodia Wallet is in Profile. Laos opens Wallet from the main navigation and Reports from Home or Wallet.
- Cambodia Reports support KHR and USD separately, Vietnam uses VND, and Laos uses LAK. The selected period, filters, and currency carry into transaction history. Downloads use the same filtered records. Business reports group gross sales by payment method, machine type, and current location. Vietnam also has a dedicated sample tax report.
- One fictional account has 16 machines in Cambodia and 13 in Vietnam and Laos. Sample receipts use UTC+07:00 business days and stay stable across demo days. Shared machines display Manager or Viewer access. Business reports and Wallet use owned machines.
- Machine details show seven daily totals. Machine transaction history shows monthly sales by payment method and exports English sample PDF reports with a summary and transaction detail.
- Samples use gross sales and contractual owner-share percentages where applicable. Vietnam shows revenue reports and direct-to-bank digital payments. In wallet markets, the demo settles prior-day digital earnings and reserves requested demo withdrawals. Cash stays with the operator.
- The sales report represents the generated daily ledger. Offline machines can hold unreported cash activity. The app only totals recorded transactions and shows the last known synchronization time. Missing sensor data is labeled unavailable.
- Coffee reports rank eight drinks by quantity sold. Noodle lockers appear in My Machines and can link to one coffee machine for hot water. Platform assignments determine the number of slots or vending channels and whether cooling is available. Cambodian coffee, ice, regular vending, and laundry machines use KHR for their bill acceptors.
- Supply checkout stores the delivery pin, contact, quoted fee, and unit prices. Orders and service requests have separate status histories. Order payments and machine commands are simulated. Configuration changes, drafts, and notification preferences are stored in the current browser. Scan supports browser QR detection when available and manual lookup by machine code.
- The map is illustrative. Google Maps links use the corresponding location coordinates. The demo assistant matches common questions to deterministic summaries of the shared dataset and keeps currencies separate. Profile settings include normal, offline, empty, and service-error scenarios.
- To test persistence, place a sample order or create a service ticket, refresh, and open its history. Clear this site's browser data to reset the demo.

### Architecture

| Path | Responsibility |
| --- | --- |
| `src/models.ts` | Typed machine, transaction, location, order, and service contracts |
| `src/data.ts` | Fictional fixtures, business-day logic, reports, and wallet projections |
| `src/fleet.ts` | Daily machine sales index, actionable issues and open service work |
| `src/supply-orders.ts` | Quotes, price snapshots, order transitions and repeat cart validation |
| `src/business-report.ts` | Shared owner-report scope, totals, history selection, and CSV |
| `src/service.ts` | Demo adapter, local persistence, and attachment preparation |
| `src/i18n.ts` | Khmer and English copy and date formatting |
| `src/ui.tsx`, `src/styles.css` | Reusable controls, cards, charts, and responsive design tokens |
| `src/main.tsx` | Hash navigation, session state, fixed tabs, loading and error handling |
| `src/business.tsx`, `src/finance.tsx`, `src/operations.tsx`, `src/account.tsx` | Business pages and demo flows |
| `tests/business.test.ts` | Date, ledger, financial reconciliation, scenario, and alert tests |

See [API_INTEGRATION.md](API_INTEGRATION.md) for the proposed backend and Flutter integration mapping. December Pilot A covers read-only revenue, earnings, machine status and details, and transaction reconciliation. The other flows are available for prototype usability evaluation.

### Build receipt

Run `npm ci`, `npm test` and `npm run build` from a clean, committed source checkout. The postbuild step adds `dist/demo-revision.json` with the source commit, package version and SHA-256 of each build file. A dirty checkout or source archive produces a preview with a null source. Do not publish such previews. Publish the complete dist output including the receipt to the static branch only when requested. Preserve the Pages configuration. Record the static commit separately after publishing. This identifies the build for review without changing approved delivery scope.
