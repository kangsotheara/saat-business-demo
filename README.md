# SAAT Business Super
SAAT Business Super 3.13 is a mobile React and TypeScript prototype. Owners manage multiple businesses with mixed equipment, branches and shared locations. All account records are fictional.

[Open SAAT Business](https://kangsotheara.github.io/saat-business-demo/) · [Review the released source](https://github.com/kangsotheara/saat-business-demo/tree/source)

**One product, two repository roles.** Maintain SAAT Business in `saat-business-super/main`. Each release mirrors its approved source tree to `saat-business-demo/source`. The demo repository’s `main` branch hosts the generated Pages build at the existing URL. Both repositories describe the same app. Preserve the customer-facing name **SAAT Business** and the installed app identity.

Start with the [production handoff](PRODUCTION_HANDOFF.md) for routes, domain rules and acceptance tests.

### App identity

| App icon | In-app logo |
| --- | --- |
| <img src="public/icon-192.png" width="84" alt="Navy launcher icon with white briefcase"> | <img src="public/media/app-logo.png" width="84" alt="Blue briefcase logo for white surfaces"> |
| [Dark master](brand/app-icon.png) for launcher, favicon, Apple touch and installation. | [Transparent master](brand/app-logo.png) on white at sign-in, Home and Profile. |

The original PNGs remain unchanged. Run `bash tools/export-brand.sh` with ImageMagick only when regenerating exports. Normal builds use the checked-in sizes.

### Prepaid balance

Open **Profile → Prepaid balance** or **Business Store → Tools**. The balance starts at zero per account and country, across all businesses. Billing shows two kinds of fees.

* **My subscriptions** lists the service, business or machine, amount, monthly or yearly cycle and next renewal. The demo offers a top-up for any shortfall on the next renewal.
* **Transaction fees** shows today’s cash and digital purchases separately. Each payment method can have a fixed charge per purchase or a percentage of each sale. The demo uses fixed cash fees and 1.5% on digital purchases. Tap a row to see a receipt calculation. Percentage fees round to the nearest whole local currency unit per receipt, with halves rounded up. The demo uses 4,000 KHR per USD on Cambodian dollar sales. These estimates do not reduce the balance.

Choose **Top up** and enter a whole amount. Generate a demo QR addressed to SAAT and simulate payment to credit it once. Expand a plan or payment method to simulate a renewal or a single sale fee. **Balance history** shows posted amounts and references. Services and prices are illustrative.

* [Cambodia · KHQR · KHR](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH&lang=en#/prepaid) uses KHR even if the owner views USD sales.
* [Laos · LaoQR · LAK](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=LA&lang=en#/prepaid)
* [Vietnam · VietQR · VND](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=VN&lang=en#/prepaid)

Demo codes are non-payable, expire after five minutes and contain no bank details. Regular sessions save activity in the browser. Trial links reset on reload. Sales payouts, bank transfers, supply orders and machine revenue are separate from prepaid credit.

### Phone access

Open the root in a new tab. Select Cambodia, Vietnam or Laos, then English or the local language. Choose Create account and use a fictional local phone number and a unique test password of at least eight characters. Read the two preview notices and tick the checkbox. Tap the displayed demo code to fill it and verify. New owners start with an empty fleet. Try demo opens the existing sample fleet separately.

Registration and recovery show six separate digit boxes. Type the code, paste it, or tap the demo code to fill all six. Log out from Profile to test sign-in or Forgot password. Recovery uses a fresh six-digit code before a new password can be set. No SMS is sent. A code lasts three minutes, allows five attempts and can be replaced after 30 seconds. Anyone with access to the same browser can reset these sample accounts. Use fictional data only. Account data stays in this browser. Clearing site data removes it. Isolated trials always use disposable records.

### Personal sales support

Open Profile → My sales agent (`#/sales-agent`). Request an agent once or start a consultation from Equipment or Plan your setup. The demo assigns a fictional agent after four seconds and sends any open consultations to that agent’s local inbox. The assignment follows the owner across businesses in the same market. Later requests go directly to the assigned agent. Closed and pre-upgrade requests stay out of the inbox.

Open My requests to check the status. From the agent profile, open Agent inbox · Demo and mark a request as reviewed. The owner sees the update in My requests. The preview models both roles in this browser. There is no external delivery or staff login.

Try `?trial=1&market=KH&lang=en&try=first#/sales-agent` for a new owner or `?trial=1&market=KH&lang=en&try=agent#/sales-agent` for an assigned owner. Cambodia shows Facebook and Telegram, Vietnam shows Zalo and Laos shows WhatsApp. Each profile includes an illustrative portrait, an office address and up to three work numbers. Tap a social name or handle to open the channel. Use the adjacent copy control for the name or handle. Phone rows support dialing and copying. All contacts are fictional. External destinations may be unavailable or unrelated to SAAT.

### Equipment showcase

Open Business Store → Equipment (`#/store/equipment`) and choose a machine. Tap Watch video for a 15-second illustrated introduction. Site guidance, setup needs and sales or usage estimates remain available without playing the clip. The two smart meters are pilots. Request consultation opens a review with the selected device, quantity and optional location or notes. Saving adds a local entry to My requests. No external request is sent.

The eight previews use the existing machine artwork and illustrative meter graphics. Replace `public/showcase/{device}.mp4` and its matching WebP cover as a pair. Use 720 × 420 H.264 with fast start, a product on the right of the cover and three five-second scenes. The player shows translated captions from `src/equipment.ts` in order of customer use, site, then sales or usage. Update timing, duration labels and captions together if the cut changes.

### Video lessons

Open a machine → Video lessons or tap the lesson label under a machine in Plan your setup. Expand a group, choose a preview and swipe up to advance. Profile → Self-service business videos opens `#/store/learn`. The included silent sample clips use English graphics and timed captions in English, Khmer, Vietnamese and Lao. They use fictional figures.

To publish lessons, edit `public/lessons/catalog.json` and redeploy. Duplicate a lesson, give it a unique ID, and set its group, targets, duration in seconds and title. Use `business` for Profile, `*` for all machines, or device keys such as `water`, `wash` and `dryer`. Groups and lessons appear in first-seen order. The first business lesson is featured. Provide a thumbnail via `poster` or a product sprite index via `art`. Supply a direct HTTPS media URL for longer videos, or a small local `./lessons/name.mp4` clip. Use portrait H.264 MP4 with fast start and range support. Set `silent` to false for sound controls. Caption entries begin at `at` seconds and use the same language order as titles. The app fetches the catalog when opened. No machine or account data is sent with catalog entries.

### Review paths

- Open the root to use a device-local account. Open `?trial=1&market=KH&lang=en&try=first#/home` for a temporary first-time water owner, or `?trial=1&market=KH&lang=en&try=tour#/overview` for four businesses. Refresh a temporary tab to reset its activity.
- In All businesses, choose Central Station to see EV charging and Car wash at one location. Open Wash & Dry with All locations to see equipment across Riverside and TK Avenue. Home, My machines and Reports use the same business and location. Switch currency separately in Cambodia.
- In **My machines**, mixed fleets open in **Categories**. Expand any equipment type to inspect its machines. Counts reflect the current business, location, search, role and status. A machine can be online and still need attention. **List** and **Map** keep the same filters. A single-category fleet opens in List.
- Open Scan QR to scan with the camera or choose one QR image. A device label starts registration or opens a registered machine. Review the business and location before activation. Moving an existing machine remains available from its settings. Confirm account connections and sample payments separately. Unknown codes stay inside the scanner.
- Open Business Store → Plan your setup (`#/store/plan`). Choose a business by icon. Add machines and quantities, then use Request consultation to review the list and enter a fictional location. My requests keeps the equipment and note separately in the current market. Try More machines for a mixed site. Packages and the calculator are optional. All prices, space estimates, operating costs and demand assumptions are illustrative. The calculator uses 30 days and simple payback on positive monthly surplus. A request saves the equipment mix locally. Creating a business starts empty or with a fixed example fleet independent of the estimate.
- Use the selector to rename, choose a primary business or deactivate a secondary business. Deactivation preserves data. Choose a new or existing location when creating a branch.
- Reports → [Monthly performance](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH&lang=en&menuDemo=1#/analytics/monthly) opens a full page showing monthly sales less manually recorded expenses. Select Add expense for the current month, enter an amount and description, then save to see the updated net and expense history. Supply orders do not create expenses automatically. Open a location before entering a branch cost. General expenses appear at the all-locations level. Sales drill-downs cover machines. Sales payouts, prepaid fees and bank controls are account-wide.
- Dryer, car wash, fuel and parking hardware use generic simulated equipment controls. Laundry cycle times, meter readings, payments, telemetry, equipment pairings and requests are local simulations. No external orders, dispatch, machine commands or bank operations are sent.

- This project was derived from [SAAT Business Demo source](https://github.com/kangsotheara/saat-business-demo/tree/c6893610b12a8d723a2a40483afa220f3b6ed993). Building photographs from [Unsplash](https://images.unsplash.com/photo-1460317442991-0ec209397118) and [Unsplash](https://images.unsplash.com/photo-1545324418-cc1a3fa10c00).

### Machine workspace

 The live demo uses fictional transactions, accounts, locations, and machine telemetry. Use it to review the design and agree on behavior before implementing the corresponding Flutter workflows.

### Review the prototype

- `npm ci` installs the locked dependencies.
- `npm run dev` opens the development server.
- `npm test` runs business-logic tests with Node.js 22 or later.
- `npm run build` checks TypeScript and produces the static release in `dist/`.
- `node tools/standalone.mjs /path/to/preview.html` builds a browser-openable HTML file with embedded assets.
- The main branch contains source code. Serve `dist/` from a static host for private testing. Hash routes support refresh and direct navigation on a static host.

### Original machine workflows

For a clean walkthrough, open `?trial=1&market=KH&lang=en#/home`. Reloading resets its sample activity. The same option in Developer Preview opens the selected country and language. The standard build uses browser storage. For a phone home-screen launch use the normal Pages URL. The manifest and icons are bundled. The online version requires a connection.

1. Select KH, VN or LA in the top bar. The sliders open the existing developer preview. Profile contains language settings. Switching markets preserves separate activity and returns from detail pages to Home.
2. On Home, select a day in the chart. Tap the amount for that day's report or the count to see the receipts. All markets use the local UTC+07:00 business clock. The current period compares with the same number of preceding days through the same local minute on the final day.
3. Open Needs attention. Review offline machines, filter dates within seven days, recorded empty stock, existing flags and active service requests. Use the ticket link to follow a case. Managers can open a prefilled service request. Viewers see status only. Machine search, role, location, list/map, pagination and receipt filters follow the browser history entry.
4. In Reports, open a machine type, location or ranked drink to see matching transactions. Compare cash and digital earnings with Sales payouts. Payout receipts and settlement rows display the owner's digital share, while business receipts show gross sales. The backend must enforce access and supply the actual settlement ledger.
5. In Order supplies, add an item and choose a sample pin and phone. Simulate payment on the preview QR screen. Before confirmation, moving to a different fee zone resets the simulated payment. Use Dispatch staff preview to advance through confirmation, shipping and delivery, with optional fictional photo proof. Reorder into the current cart using today's catalog prices. The provider and staff transitions are local simulations. No real payment, refund or dispatch is made.

### Demo behavior

- All three markets open Reports from the main navigation. All have Prepaid balance in Profile. Cambodia and Laos also have Sales payouts.
- Cambodia Reports support KHR and USD separately, Vietnam uses VND, and Laos uses LAK. The selected period, filters, and currency carry into transaction history. Downloads use the same filtered records. Business reports group gross sales by payment method, machine type, and location at sale time. Vietnam also has a dedicated sample tax report.
- One fictional account has 16 machines in Cambodia and 13 in Vietnam and Laos. Sample receipts use UTC+07:00 business days and stay stable across demo days. Shared machines display Manager or Viewer access. Business reports and Sales payouts use owned machines.
- Machine details show seven daily totals. Machine transaction history shows monthly sales by payment method and exports English sample PDF reports with a summary and transaction detail.
- Samples use gross sales and contractual owner-share percentages where applicable. Vietnam shows revenue reports and direct-to-bank digital payments. In Cambodia and Laos, the demo settles prior-day digital earnings and reserves requested demo withdrawals. Cash stays with the operator.
- The sales report represents the generated daily ledger. Offline machines can hold unreported cash activity. The app only totals recorded transactions and shows the last known synchronization time. Missing sensor data is labeled unavailable.
- Coffee reports rank eight drinks by quantity sold. Noodle lockers appear in My Machines and can link to one coffee machine for hot water. Platform assignments determine the number of slots or vending channels and whether cooling is available. Cambodian coffee, ice, regular vending, and laundry machines use KHR for their bill acceptors.
- Supply checkout stores the delivery pin, contact, quoted fee, and unit prices. Orders and service requests have separate status histories. Order payments and machine commands are simulated. Configuration changes, drafts, and notification preferences are stored in the current browser. Scan supports browser QR detection when available and manual lookup by machine code.
- The map is illustrative. Google Maps links use the corresponding location coordinates. The demo assistant matches common questions to deterministic summaries of the shared dataset and keeps currencies separate. Profile settings include normal, offline, empty, and service-error scenarios.
- To test persistence, place a sample order or create a service ticket, refresh, and open its history. Clear this site's browser data to reset the demo.

### Architecture

| Path | Responsibility |
| --- | --- |
| `src/models.ts` | Typed machine, transaction, location, order, and service contracts |
| `src/data.ts` | Fictional fixtures, business-day logic, reports, and payout projections |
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

### Test universal Scan QR

Select **Try demo → Scan QR** or open a temporary session in [Cambodia](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH&lang=en#/scan), [Vietnam](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=VN&lang=en#/scan) or [Laos](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=LA&lang=en#/scan). Point the camera at one of the [sample QR images](tests/qr) on another screen, or save one and choose **Upload QR image**. Both methods use the same resolver.

* **01 Activate** asks for a business and location. Review and confirm, then scan again to open the machine.
* **02 Connect** identifies the device and account before confirmation.
* **03 KHQR**, **04 VietQR** and **05 LaoQR** open a payment review in the matching country. These are simulated SAAT references. No funds move.
* **06 Machine** and **07 Store** open existing destinations after review. **08 Unsupported** should allow another scan without opening a link.

Check that a canceled action changes nothing and a second scan cannot repeat a confirmed payment or connection. Denying camera access must leave image upload available. See the [integration notes](API_INTEGRATION.md#universal-scan-qr) for the native Flutter implementation.
