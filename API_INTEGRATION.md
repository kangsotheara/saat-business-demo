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
| Wallet and settlements | `GET /v1/businesses/{id}/wallet?currency=`, `GET /v1/businesses/{id}/settlements` | Future validation. Use authoritative settlement ledger fields for pending, settled, reserved and withdrawable balances |
| Orders, service, notifications | Read APIs for catalogs, work orders, and notification events | Future workflows. Design mutation permissions, idempotency, audit events, and access-scoped uploads before enabling writes |
| Assistant | Scoped report queries through an authenticated backend | Future workflow. Return dated values and references to the underlying machine, alert, or transaction records |

## Flutter handoff

Mirror the typed view-model contracts in Dart, with presentation state in Riverpod and deep-link navigation in GoRouter. Preserve product-specific sensor capabilities, minor-unit money values, stable IDs, and the Phnom Penh business date. Use the Khmer translations as the source for ARB localization and port the UX flows using the same fictional data fixtures before connecting a staging API.

Use one report filter model for the summary, charts, transaction history, and exports. Carry the market, currency, date range, location, machine type, optional machine ID, and selected payment method across navigation. Use current machine assignments for location totals and enforce owner scope in the server-side query. Record machine currency and the menu item sold on each receipt so future price, name, or currency changes preserve the original sale.

## December acceptance checks

1. Sum each machine's recorded sales and owner earnings into the dashboard and analytics for the same day and currency.
2. Compare online, offline, and attention counts with the filtered machine list.
3. Verify a machine's last report, optional sensors, transaction detail, and timestamp through refresh and direct navigation.
4. Verify that any cash collected during a machine outage appears only after synchronization.
5. Keep pilot routes read-only and validate authorization at the API boundary.
