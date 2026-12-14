# Proposed SAAT production integration

The paths shown below are proposed contracts for the CTO to map to the existing SAAT API. This prototype uses the demo adapter in `src/service.ts`.

| Workflow | Proposed authenticated read contract | Integration notes |
| --- | --- | --- |
| Current owner and business | `GET /v1/me`, `GET /v1/businesses/{id}` | Derive tenant scope and permissions from the authenticated session |
| Sales and owner earnings | `GET /v1/businesses/{id}/sales-summary?from=&to=&currency=&machineId=` | Group timestamps in Asia/Phnom_Penh and return each currency separately |
| Machines and attention | `GET /v1/businesses/{id}/machines` | Return connectivity, attention reasons, last seen, location and supported measurement capabilities |
| Machine detail | `GET /v1/machines/{id}`, `GET /v1/machines/{id}/telemetry` | Keep measuredAt, receivedAt and last connection distinct. Use nullable fields for missing sensors |
| Recorded transactions | `GET /v1/businesses/{id}/transactions?from=&to=&currency=&cursor=` | Paginate and expose immutable references, method, gross minor units, owner minor units and recorded timestamps |
| Location views | `GET /v1/businesses/{id}/locations` | Include coordinate presence and permit an optional map service |
| Sales payouts and settlements | `GET /v1/businesses/{id}/wallet?currency=`, `GET /v1/businesses/{id}/settlements` | Future validation. Use authoritative settlement ledger fields for pending, settled, reserved and withdrawable balances |
| Orders, service, notifications | Read APIs for catalogs, work orders, and notification events | Future workflows. Design mutation permissions, idempotency, audit events, and access-scoped uploads before enabling writes |
| Assistant | Scoped report queries through an authenticated backend | Future workflow. Return dated values and references to the underlying machine, alert, or transaction records |

## Personal sales agent contracts

Proposed authenticated calls for production

| Call | Behavior |
| --- | --- |
| `GET /v1/me/sales-agent` | Return unassigned, pending or assigned for the authenticated owner and active market. Include approved name, portrait URL, one to three work numbers, address and local channels with display name, handle, phone and verified destination only for the assigned agent. |
| `POST /v1/me/sales-agent/requests` | Reuse an existing pending or active assignment. The platform selects an eligible agent in that market. Enforce uniqueness by owner and market. |
| `POST /v1/me/consultations` | Accept an idempotency key, business type, equipment lines and optional site note. Resolve the owner and recipient on the server. Persist the request with its delivery state before confirming it. If unassigned, enqueue an appointment and forward open items atomically when the agent is selected. |
| `GET /v1/me/consultations` | Return only the owner's items with pending, delivered, reviewed or closed status. Preserve original quantities and notes. |
| `GET /v1/staff/consultations` and `POST /v1/staff/consultations/{id}/review` | Require authenticated agent access. Check active assignment and market for every read and update. Record who reviewed the request and when. |

Resolve verified social contacts on the server. Use Telegram and Facebook in KH, Zalo in VN and WhatsApp in LA. The sales inbox is independent of those channels. Never send notes to a social account automatically.

## Flutter handoff

Mirror the typed view-model contracts in Dart, with presentation state in Riverpod and deep-link navigation in GoRouter. Preserve product-specific sensor capabilities, minor-unit money values, stable IDs, and the Phnom Penh business date. Use the Khmer translations as the source for ARB localization and port the UX flows using the same fictional data fixtures before connecting a staging API.

Use one report filter model for the summary, charts, transaction history, and exports. Carry the market, currency, date range, location, machine type, optional machine ID, and selected payment method across navigation. Use current machine assignments for location totals and enforce owner scope in the server-side query. Record machine currency and the menu item sold on each receipt so future price, name, or currency changes preserve the original sale.

## Original machine workflows

The following links point to the earlier machine demo for reference. Use this repository’s main branch and [production handoff](PRODUCTION_HANDOFF.md) for SAAT Business Super.

| Market | Language choices | Sales reports | Money and payment behavior |
| --- | --- | --- | --- |
| [Cambodia](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH) | Khmer or English | Reports tab, KHR and USD independently | Prepaid balance in KHR via KHQR, separate Sales payouts and cash |
| [Vietnam](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=VN) | Vietnamese or English | Reports tab, VND, sample tax reports | Prepaid balance in VND via VietQR, sales paid directly to owner bank |
| [Laos](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=LA) | Lao or English | Reports tab, LAK | Prepaid balance in LAK via LaoQR, separate Sales payouts |

Keep the tax entry exclusive to Vietnam. The tax screen is a sample export for review. The demo makes no filings. Keep currency selection for reports separate from machine price configuration and supply checkout. In a production app, the server should determine the active business and available countries.

### Access and machine assignment

- Owners manage access, downloads and payment settings. Confirm the account name after phone lookup. Each machine can have one manager and multiple viewers. Do not let a stale invitation replace a more recent manager assignment.
- Managers see machine transactions and can use operational settings. Viewers see status and aggregate performance. Neither role adds that machine's revenue to the user's own dashboard, sales payouts, business exports or tax reporting.
- In Cambodia, water, ice, coffee, detergent, full-size vending, laundry, EV and bill-accepting Mini use KHR. Condom vending, cashless Mini and noodle lockers support the configured KHR or USD mode. Changing vend currency clears editable menu prices and discounts while retaining stock. Keep old receipt currency and amount intact.
- The platform assigns cabinet count, Mini channel count and cooling capability. A locker can operate independently or link to one available coffee machine for hot water. Coffee has eight menu positions, a physical cup count and sales by drink. The current noodle fixtures outside Cambodia retain their existing locker settings and have no generated sales. Confirm hardware currency support before enabling real sales there.

### What to verify when porting

| Owner action | Expected result |
| --- | --- |
| Tap a day on Home, then its gross amount | Report for that day, currency and owned machines. Count opens the ledger for the same scope. |
| Select a payment, site, type or drink | Matching receipts. For coffee, rank by cups and reconcile sales across receipts. A receipt can represent multiple cups. |
| Review cash and digital earnings | Digital owner share is eligible for settlement in Cambodia and Laos. Cash is recorded separately. Demo available funds are settled digital earnings less reserved demo withdrawals. |
| Find a machine needing attention | Use the issue reason and existing ticket when present. Offer a prefilled request only to a permitted role. The attention count overlaps online and offline totals. |
| Move an order before confirmation | Show the new delivery fee. In the demo, a changed total resets the simulated payment. In production the platform needs an explicit adjustment or refund flow before collecting any difference. |
| Dispatch and reorder | Dated transitions through confirmation, shipping and delivery. Keep original line snapshots and optional proof. Reordering uses current prices and a new delivery quote. |

For live payments, verify provider events on the server and deduplicate by event ID. Bind the order, market, currency, amount and quote revision. Use authorized staff endpoints for dispatch and store proof as a restricted attachment. The preview buttons, trial mode and browser storage belong only in the prototype.

## December acceptance checks

1. Sum each owned machine's recorded sales and owner earnings into the dashboard and analytics for the same day and currency.
2. Compare online, offline, and attention counts with the filtered machine list.
3. Verify a machine's last report, optional sensors, transaction detail, and timestamp through refresh and direct navigation.
4. Verify that any cash collected during a machine outage appears only after synchronization.
5. Keep pilot routes read-only and validate authorization at the API boundary.


## Proposed phone authentication contract

- Create an expiring challenge for a normalized phone, country and purpose (registration or recovery). Return a challenge ID, expiry and resend time. Deliver the OTP through the SMS provider only. Limit attempts by challenge, number and client. Use generic recovery responses.
- Verify the challenge on the server. Issue a short-lived, single-use proof scoped to its phone and purpose. Replacement codes invalidate prior challenges.
- Exchange registration proof, password and policy acceptance for a unique owner and session. Sign-in requires the selected country, phone, password and current policy acceptance. Persist approved policy versions and acceptance time. Derive account and sales ownership from the session.
- Exchange recovery proof and a new password once. Revoke other sessions and return to sign-in. End the server session on logout. Keep passwords, proof values and OTPs out of logs, analytics and URLs.


## Proposed prepaid integration

1. Read the authenticated owner's market account and paginated entries from `GET /v1/me/prepaid`. Scope the currency to KHR, LAK or VND. Keep this account separate from machine sales, bank payouts and supply orders.
2. Create a short-lived top-up using `POST /v1/me/prepaid/top-ups` with a positive whole amount and an idempotency key. Resolve the verified SAAT merchant on the server. Return a reference, provider QR, amount, currency and expiry. Use KHQR, LaoQR or VietQR for the respective country.
3. Read payment status by reference. Verify the provider event and match recipient, account, market, reference, currency and amount. Post a single immutable credit atomically with the verified payment. Reconcile late or mismatched events before any adjustment.
4. Bill transaction fees by unique event and subscription fees by unique account, plan and period. Apply approved rates server-side. Check available credit atomically and handle insufficient funds without an overdraft. The owner client cannot issue charges or mark a top-up paid. Preserve an audit trail for reversals.
5. Return active service contracts with stable subscription ID, product name, covered business or machine ID and label, billing cycle, amount, currency and next renewal date. Use the subscription ID and billing period to distinguish two machines on the same product. Return any renewal shortfall using the current balance.
6. Summarize eligible purchases by local business date and payment method. Include cash receipts and confirmed digital sales from owned machines. Return counts, applied rates and fee totals separately from posted debits. Include the source receipt and machine or the subscription and period on each fee entry. The example prices and products in the demo do not define commercial terms.
7. Resolve a single effective rule per receipt for either cash or digital. Return a fixed amount in the prepaid currency or a percentage in basis points applied to the purchase amount before owner sharing. Save the rule version, original gross and currency, converted basis and conversion rate when applicable, rounding policy and final debit. Sum individual receipt fees. Never charge a fixed fee per item or apply both rules to the same receipt. Historical entries without pricing detail retain their original debit. Replace the demo conversion and rounding policy with approved server terms.

## Universal Scan QR

Use a single full-screen native scanner for QR-only camera frames and images selected by the user. No manual equipment entry. Pause capture before showing a result. Dismissal cancels the action and resumes scanning. Do not store raw QR payloads, image content or camera frames.

The resolver uses an allowlist of local examples. SAAT-DEMO machine labels resolve only in the active authorized fleet. SAAT:1:ACTIVATE starts a business and site review. SAAT:1:CONNECT shows the proposed device and account. SAAT:1:PAY looks up a sample invoice and market before review. The Store action is read-only. An active local prepaid reference can reopen the existing top-up, never mark it paid. New types require an explicit resolver and an approved destination.

For a production integration use the authenticated account, server-side permissions, expiry, canonical device or payment record and idempotent confirmation. Keep arbitrary URLs and unsupported payment data inert. The pre-release makes no real payments or changes to remote accounts.
