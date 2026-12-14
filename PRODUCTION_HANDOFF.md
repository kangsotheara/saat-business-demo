# SAAT Business Super · Production handoff

After phone sign-in, the owner lands in their primary business or the requested route. They can switch businesses, filter by location, manage machines and review recorded sales. The Business Store handles expansion. The prototype uses fictional accounts and local writes. Treat its screens and tests as examples of user behavior. Confirm backend contracts with the service owner before connecting real accounts.

## Release and branding

SAAT Business Super is the current owner-app reference. Develop once on `saat-business-super/main`. Pin the reviewed public source snapshot in `saat-business-demo/source` and publish its verified static output to `saat-business-demo/main`. Check `demo-revision.json` against that snapshot and compare the two Git tree IDs. Preserve the demo URL, relative asset paths, manifest ID, scope and existing app data. Prototype changes do not authorize live operations.

* Use the navy, white-briefcase master in `brand/app-icon.png` for launcher and store exports. Let the operating system mask its edges. Use the inset variant only when a mask is requested.
* Use `brand/app-logo.png` on opaque white for authentication, the owner dashboard and Profile. Preserve transparency in the source, square bounds, the full ring, colors and blue briefcase. Keep a white surface in dark mode. See `src/brand.tsx` for the shared renderer.
* Verify normal sign-in, Try demo and isolated Home and Profile routes across KH, VN and LA. Check that language controls stay accessible and the logo keeps its proportions. Check that the installed icon shows the white briefcase after a fresh install. Test native iOS and Android builds separately.

## Prepaid fee account

Use `#/prepaid` from Profile in all three countries. Old `#/wallet` bookmarks open the same screen. The previous settlement functions remain under Sales payouts (`#/payouts`) in KH and LA. Preserve settled earnings, pending amounts and withdrawals during upgrade. Never convert them to prepaid credit. Vietnam keeps direct owner bank settlement.

Use `src/prepaid.ts` for the demo ledger and `src/prepaid-screen.tsx` for top-up and history. Each owner has one independent fee balance per country across businesses. Confirm a local QR to SAAT once, including on a retry. Verify cancellation, expiry, market switching, reload, insufficient funds and duplicate fee events. Verify that payout amounts and sales reports stay unchanged. See `tests/prepaid.test.ts`.

Billing reads the sample contracts and purchase fees in `src/fee-plans.ts`. Check the business and machine scopes, monthly and yearly renewal dates, and separate daily estimates for cash and digital sales. Use `#/prepaid/top-up` for KHQR, VietQR or LaoQR. Confirm an individual demo debit and open Balance history to trace it to its receipt or subscription period. Empty and delegated-only fleets should show no owned subscriptions. See `tests/fee-plans.test.ts`. Replace sample plans and prices with the billing service response.

For each cash or digital receipt apply one SAAT rule, fixed per transaction or percentage of gross sale. Show the assigned rule in Billing and preserve the actual fee calculation with the receipt in history. A change in plan must never reprice a posted fee. Test both rules on both methods, including mixed currencies, small purchases, per-sale rounding and duplicate events. Remove the simulation controls in production.

Replace the sample QR payload, confirmation button and test fee controls with server-issued payment intents and verified accounting events in production. No subscription price or transaction rate has been agreed in this prototype.

## Phone and agent acceptance checks

For registration and password recovery, show six equal boxes in one row with one digit per box. In Flutter use one numeric input with one-time-code autofill. Preserve leading zeros, support full-code paste and individual corrections, and enable verification only when all six digits are present. Clear the boxes on resend. Reuse the same component in both flows.

Use the root for authentication. Trial URLs bypass sign-in and only show disposable samples. Verify that a sign-out returns to the form, a registered owner cannot see another test owner’s fleet or agent, and Try demo keeps its saved fleet. Require explicit acceptance on sign-in and creation. Reject mismatched passwords, wrong markets, duplicate registrations, stale or reused codes and recovery without verification. Changing a contact phone must leave the login identity unchanged.

Replace the entire local adapter in `src/auth.ts` and the tab session in `src/main.tsx` before production. Display approved, localized, versioned policies. Record both versions and the consent timestamp on the server. Use server sessions, real SMS verification, server-enforced attempt limits and recovery revocation. Remove code previews, guest access, trial bypasses and developer controls from live deployments. The generated portraits and all demo contact details must be replaced by approved directory records.

## Start a development task

1. Run `npm ci` and `npm run dev`. Open the route below, then reproduce it in a trial with `?trial=1&market=KH&lang=en&try=tour#/overview`. The query goes before the hash. Reloading resets trial activity.
2. Trace the flow from `index.html` to `src/main.tsx`. Follow `resolveRoute`, the market rules, the scoped data and the screen component. Read the corresponding domain tests before changing the flow.
3. Write down the actor, market, business, location, machine, currency and expected result. Include the empty, offline, forbidden and failed states. Capture a passing example and a rejected example as tests.
4. For a Flutter port, map the same route parameters to GoRouter. Use Riverpod providers keyed by account, market and scope. Put typed repositories behind the views so fixtures and authenticated services can run the same behavior tests. The web demo remains a reference during the port.

## Route and code map

Paths in this table start after `#/`. Source paths are relative to `src/`. An active business can prefix a path, for example `wash/machines`. The default fleet uses `machines`.

| Owner action | Route | Code to follow | Expected result |
| --- | --- | --- | --- |
| Switch business or location | `home`, `overview`, `store/manage` | `workspaces.ts`, `owner.tsx`, `portfolio.ts` | One primary business per market. Deactivation retains history. Overview groups enabled businesses or shared locations. |
| Request a sales agent | `sales-agent`, `store/requests`, `store/agent-inbox` | `sales-agent.ts`, `sales-agent-screen.tsx`, `business-store.tsx` | Show one personal agent per owner and market across businesses. Route equipment and planner consultations through the same assignment. Agent inbox is a demo role preview. |
| Explore equipment | `store/equipment/:id` | `business-store.tsx`, `equipment.ts`, `setup-plan.ts` | Show one product and an optional video. Pause for consultation. Save only the selected device and quantity under its business category. A production inquiry needs a server receipt before showing submission success. |
| Plan a setup | `store/plan/:template`, `store/requests` | `business-store.tsx`, `setup-plan.ts`, `owner.tsx` | Choose a business icon and machine quantities. Review before submitting. A consultation creates one request. It grants no machine access and takes no payment. |
| Create a business, activate a scanned device or move an existing machine | `store/create/:template`, `store/link`, `store/branch/:unit`, `scan` | `owner.tsx`, `portfolio.ts` | A machine has one active assignment. A business can have many sites and a site can host several businesses. Verify ownership before linking. |
| Check machines | `machines`, `locations`, `machine/:id` | `business.tsx`, `fleet.ts`, `machine-access.ts` | Group filtered machines by device type, falling back to kind. Keep washer and dryer separate. Count attention independently of connectivity. Restore open sections and per-group pagination on return. List and Map use the same results. Distinguish offline, disabled, scheduled closure and missing telemetry. Preserve the last sync time. |
| Change settings | `machine-settings/:id`, `team/:id` | `service.ts`, `machine-access.ts`, `operation-schedule.ts`, device modules | Check capabilities and role for the selected machine. Enforce the same rule on a direct link and on every API call. |
| Reconcile sales | `analytics`, `ledger/report`, `transaction/:id` | `business-report.ts`, `reports-screen.tsx`, `portfolio.ts`, `owner.tsx` | Carry date range, currency and filters through to receipts and exports. Deduct recorded expenses once when showing monthly performance. |
| Request service or supplies | `service`, `supplies`, `cart`, `order/:id` | `service-workflow.ts`, `supply-orders.ts` | Keep service tickets and order histories separate. Preserve confirmed quantities, unit prices and delivery quote. |
| Learn | `profile` → `store/learn` or a machine’s lessons | `lessons.ts`, `lessons-screen.tsx`, `../public/lessons/catalog.json` | Match lessons to device or business. Test group expansion, preview, vertical playback, captions and return to the previous screen. |

## Decisions the backend must enforce

- **Identity and roles.** Obtain memberships from the authenticated session. Owners control access and financial settings. A manager can operate assigned equipment. A viewer has read-only access. Exclude delegated machines from owner earnings. Never use the URL, sample QR or browser state as proof of ownership.
- **Market.** Use `markets.ts` for currency, language and route eligibility. Cambodia uses Khmer or English and separates KHR from supported USD sales. Check the machine’s currency capability. Vietnam uses Vietnamese or English, VND and the Vietnam report. Laos uses Lao or English and LAK. Cambodia alone supports revenue splitting. Scope caches and drafts by market and account.
- **History.** Store the machine, assignment, location, currency, amounts, payment method and effective time on each transaction. Late uploads belong to the assignment at sale time. Use stable transaction IDs to deduplicate offline replays. The demo uses UTC+7 and minute precision. Use authoritative timestamps and explicit transfer boundaries in production.
- **Money.** Use integer minor units and explicit currency. Keep gross sales, owner share, physical cash, digital settlement and prepaid fees distinct. Reconcile against the ledger. Never credit a balance from a client confirmation. The setup calculator uses illustrative inputs and a 30-day month.
- **Commands.** Separate requested settings from reported device state. Send a unique operation ID and the expected configuration version. Show pending until acknowledgement, then refresh. On timeout, query status before retrying. Preserve an audit trail. Apply the same duplicate protection to orders, requests and withdrawals.

## Personal sales agent handoff

The local timer and sample contact directory demonstrate the full appointment cycle. In production, obtain the active agent and verified public work contacts from the platform. Keep private staff data out of bundles. Use an authenticated staff interface for inbox access. Remove the owner-facing demo inbox and its review controls. Treat owner contact and consultation notes as private data visible only to the owner and authorized staff.

Test a pending appointment across reloads, a second consultation while waiting, cancellation before assignment, reassignment during submission, duplicate retries, account changes and market changes. A closed item stays closed. A consultation grants no access to machines, wallet or reports. Technical service tickets and supply orders keep their existing workflows.

## Replace the demo in stages

| Demo behavior | Production dependency | First verification |
| --- | --- | --- |
| `service.ts` reads local storage, `data.ts` creates records and developer preview overrides values | Authenticated read repositories and server permissions. Exclude demo accounts, trial controls and developer overrides from production builds. | A second account cannot load the first account’s machine, even by ID. |
| Local fleet, reports and synthetic telemetry | Device registry, assignment history, telemetry timestamps and ledger queries | Move a machine, replay one late receipt twice and check that it appears once at the original site. |
| Requests and actions update local state | Authorized command and workflow endpoints with persistent status | Interrupt the response, reopen the screen and retry. Only one request exists. |
| Demo payment, bank and tax screens | Verified provider events, server reconciliation and approved export rules | Duplicate callbacks have no additional effect. A failed payment stays unpaid. Sample exports make no filing. |

See [API integration](API_INTEGRATION.md) for proposed read contracts. Confirm endpoint names, authentication, error responses, pagination, provider callbacks and device acknowledgements separately. This repo contains no live service credentials.

## Acceptance checks

Run `npm test` and `npm run build`. Check the affected workflow in a regular session and a trial. Verify all three markets and relevant roles. Check back navigation, refresh, empty data and narrow phone screens. In the tour, Central Station should show both EV charging and car wash. Compare its filtered receipts with the matching overview total in one currency. For changes to setup, confirm that saving a consultation leaves the fleet count unchanged.

The unit tests cover domain logic. Device acknowledgement, provider settlement, cross-account isolation and live API behavior require separate integration tests. Record what was exercised, what remains simulated and the exact source revision for each review.
