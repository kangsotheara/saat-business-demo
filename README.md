# SAAT Business

[Open SAAT Business](https://kangsotheara.github.io/saat-business-demo/) · [Released source](https://github.com/kangsotheara/saat-business-demo/tree/3b5b70b80aef2744a6c69add11d138bcf6913d1d) · [Build receipt](./demo-revision.json)

This is the public SAAT Business Super 3.13.0 demo. Select **Try demo** for the sample fleet. Use fictional details when testing registration. For **Create account** or **Forgot password**, enter the six-digit code in the boxes, paste it, or tap the demo code. The demo sends no SMS. Open Profile → Prepaid balance to view subscriptions, check fixed and percentage fees on cash and digital purchases, and simulate a top-up by KHQR, LaoQR or VietQR. QR codes cannot move real funds. All accounts, assignments and requests stay in the browser.

[Reports](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH&lang=en&menuDemo=1#/analytics) opens the Cambodia sample with 14 machine types. Select **Monthly performance** to see the breakdown, or choose a menu item to see its receipts. The selected location follows you across Home, My machines and Reports.

[Transaction history](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH&lang=en&menuDemo=1#/ledger/report?market=KH&currency=KHR&period=week) shows the selected period and total above the payment tabs. Filter by cash or digital payments, search for a receipt and scroll for more transactions. Open a receipt to copy its reference or view the machine. Going back restores the filter and list position.

[My machines](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH&lang=en#/machines) opens in **Categories** for mixed fleets and **List** for a single category. Expand a category to see its machines. Counts reflect the selected business, location and filters. Switch between **Categories**, **List** and **Map** without losing your search.

**Scan QR** opens the camera with an option to upload a QR image. Use the [eight demo QR images](https://github.com/kangsotheara/saat-business-demo/tree/3b5b70b80aef2744a6c69add11d138bcf6913d1d/tests/qr) to try device activation, account linking, simulated payments and navigation. A new machine requires a business and location. Scanning a registered machine opens its details. All changes require review. [Try the scanner](https://kangsotheara.github.io/saat-business-demo/?trial=1&market=KH&lang=en#/scan).

Maintain the app in **saat-business-super**. The **source** branch here mirrors the approved release. This **main** branch contains the generated GitHub Pages build. Run `npm ci`, `npm test` and `npm run build` on the pinned source to reproduce it. See the [development guide](https://github.com/kangsotheara/saat-business-demo/blob/3b5b70b80aef2744a6c69add11d138bcf6913d1d/PRODUCTION_HANDOFF.md) and [original brand assets](https://github.com/kangsotheara/saat-business-demo/tree/3b5b70b80aef2744a6c69add11d138bcf6913d1d/brand).
