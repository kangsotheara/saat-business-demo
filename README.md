# SAAT Business Mobile
The mobile-width React and TypeScript prototype for SAAT machine owners. The live demo uses fictional transactions, accounts, locations, and machine telemetry. Use it to review the design and agree on behavior before implementing the corresponding Flutter workflows.

### Review the prototype

- `npm ci` installs the locked dependencies.
- `npm run dev` opens the development server.
- `npm test` runs business-logic tests with Node.js 22 or later.
- `npm run build` checks TypeScript and produces the static release in `dist/`.
- `node tools/standalone.mjs /path/to/preview.html` builds a browser-openable HTML file with embedded assets.
- GitHub Pages serves the static release from the repository's `main` branch. Copy the contents of `dist/` to that branch when publishing. Hash routes support refresh and direct navigation on a static host.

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
| `src/business-report.ts` | Shared owner-report scope, totals, history selection, and CSV |
| `src/service.ts` | Demo adapter, local persistence, and attachment preparation |
| `src/i18n.ts` | Khmer and English copy and date formatting |
| `src/ui.tsx`, `src/styles.css` | Reusable controls, cards, charts, and responsive design tokens |
| `src/main.tsx` | Hash navigation, session state, fixed tabs, loading and error handling |
| `src/business.tsx`, `src/finance.tsx`, `src/operations.tsx`, `src/account.tsx` | Business pages and demo flows |
| `tests/business.test.ts` | Date, ledger, financial reconciliation, scenario, and alert tests |

See [API_INTEGRATION.md](API_INTEGRATION.md) for the proposed backend and Flutter integration mapping. December Pilot A covers read-only revenue, earnings, machine status and details, and transaction reconciliation. The other flows are available for prototype usability evaluation.
