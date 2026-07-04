
# BizTrack Control Center — Priority 1 Enterprise Upgrade

This is a very large scope (9 full modules, each with workflows, approvals, notifications, reports, and cross-module integration). Shipping it all in a single turn would produce shallow, buggy code. I'll break it into 4 delivery waves so each module ships production-ready, with DB schema, RLS, edge functions, UI, and integrations properly wired.

## Delivery Waves

### Wave 1 — Foundation (Roles, Permissions, Multi-Branch, Audit)
Everything else depends on this.
- **Custom Roles & Permissions**: `roles`, `role_permissions`, `user_role_assignments` tables. Permission matrix (module × action). `usePermissions()` hook + `<Can action="..." module="..." />` gate component. Seed 14 default roles.
- **Multi-Branch upgrades**: `branch_assignments` per user, active-branch switcher in Topbar, "All Branches" view for Owner. Scope existing queries by `branch_id`.
- **Audit Logs**: extend existing `audit_logs`; central `logAction()` helper used by every mutation.

### Wave 2 — Procurement (PO + Supplier Credit + GRN)
- **Purchase Orders**: extend `purchase_orders`/`purchase_order_items` with status workflow (draft → approved → partial → received → invoiced → paid → completed). Approval action, partial receiving, GRN generation (PDF), auto inventory movement on receive, print PO.
- **Supplier Credit (AP)**: `supplier_invoices`, `supplier_payments` tables. Outstanding balance, due dates, statements, reminders.

### Wave 3 — Inventory Ops (Stock Transfer, Barcode, Expiry/Batch)
- **Stock Transfers**: `stock_transfers`, `stock_transfer_items` with request → approve → in-transit → receive → reject-damaged flow. Real-time updates via Realtime. Printable transfer note.
- **Barcode**: add `barcode` to products (already exists), auto-generate (EAN-13), print labels (multi/sheet), scan via camera (`@zxing/browser`), USB/Bluetooth (input focus + Enter), search by barcode, POS auto-focus.
- **Expiry & Batch**: `product_batches` (batch#, mfg, expiry, qty). FEFO deduction on sale. Alerts at 7/30/90 days. Block sale of expired. Batch history + reports.

### Wave 4 — Finance & Insights (Customer Credit, Profit Analysis)
- **Customer Credit (AR)**: extend `customers` with `credit_limit`, `credit_enabled`. `customer_payments` table. Credit sale flow in POS, block if over limit, statements, reminders.
- **Profit Analysis Dashboard**: Revenue, COGS, Gross/Net Profit, Margin, Expenses, Best/Worst sellers, Sales trends (line), Monthly + Branch comparison, PDF/Excel export via existing `reportExport.ts`.

## Cross-cutting (applied every wave)
- RLS scoped by business + branch + permission function
- Notifications inserts into existing `notifications` table (Realtime already available)
- Audit log entry for every important action
- Offline queue extension for POS + credit sales
- Dark/light mode + responsive (existing tokens)
- No placeholder pages — every route fully functional

## Technical Notes
- New tables: `roles`, `role_permissions`, `user_role_assignments`, `branch_assignments`, `supplier_invoices`, `supplier_payments`, `stock_transfers`, `stock_transfer_items`, `product_batches`, `customer_payments`, `goods_received_notes`.
- Edge functions: `approve-po`, `receive-po`, `approve-transfer`, `receive-transfer`, `send-payment-reminder`, `generate-barcode-batch`.
- New libs: `@zxing/browser` (camera scan), `bwip-js` (barcode render), `jsbarcode` alternative.
- ~35 new/edited files per wave.

## Timeline & Approval
Each wave = one delivery turn. I'll ship Wave 1 first (blocking foundation), then wait for you to confirm before each next wave — this keeps changes reviewable and preview stable.

## Question
Confirm you want me to start with **Wave 1 (Roles/Permissions + Multi-Branch + Audit)** now, or if you'd prefer a different starting wave (e.g. Wave 3 Barcode first for shop-floor value).
