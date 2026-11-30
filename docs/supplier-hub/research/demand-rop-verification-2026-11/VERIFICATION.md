# Demand and ROP register: app verification, 2026-11-27

Verification of the "verify first" rows in `../../SC-HUB-DEMAND-ROP-FEEDBACK-REQUIREMENTS-2026-11.md`. The build under test is branch `feat/drf-supplier-wave3-2026-11` at `a6cf39f0` (waves 1 to 4), served by the local Vite dev server. Chrome ran through Playwright at 1440×1000. The run logged no console errors.

## Verdicts

| Row | Verdict | Evidence |
|---|---|---|
| DRF-8 / BL-391 | **Built** | `StockEntryPanel.jsx` renders `inv.entry.error.batchTotal` on a batch mismatch. `AsnLinesEditor.jsx` passes the material's available batches to `BatchCell`. |
| DRF-11 / BL-394 | **Built** | `stock-simulation-scrolled.png`: the table is scrolled fully right, and Material and Supplier stay pinned under a frozen header. |
| DRF-13 / BL-396 | **Built on the PTI side** | `po-panel.png`: the PO panel carries "Order steps" (Response, Confirmations, ASN, Goods receipt, Invoice) and the Lifecycle section. The supplier Orders sequence is not built. |
| DRF-14 / BL-397 | **Answered** | `orders-list.png`: the Overdue KPI states "Past requested delivery"; a row reads "18 Aug 2026 · +2d overdue". The escalated panel states "no answer from the supplier" with a date. |
| DRF-22 / BL-405 | **Answered** | `data-health.png`: the purpose header reads "Decision here: whether the input feeds are fresh and clean enough to plan on this week", with Uses and Next. |
| DRF-23 / BL-406 | **Answered** | `order-plan.png`: the purpose line reads "Which orders to place this week, with which supplier, sized to fit the warehouse", inside a six-step strip. The Recommended orders note says a recommendation becomes a call-off only when a planner acts. |
| DRF-31 / BL-414 | **Built** | `event-calendar.png`: the Event calendar states "The CNY and Typhoon windows the Material Buffer switches on in", with a Set-a-window form and two windows in force. |
| DRF-33 / BL-416 | **Conflict: definition, not precedence** | `capacity-buffer-panel.png`: the built rule is "Protection buffer = CEILING(uplift, production MPQ), uplift = LTP − average LTP of the 3 months before; never below 0. Levels 5, 6 and 7 only." The workbook writes "(Avg LTP B over LT) − (Avg LTP A over LT) × 4 weeks". |
| DRF-37 / BL-420 | **Built** | `safety-stock.png`: Safety stock targets carries both the Safety ROP Fisik and ROP Order columns with their tips. |
| DRF-12 / BL-395 | **Built in wave 4** | `orders-list.png`: the Supplier filter ("All suppliers") sits beside the date range and the search. |

## What this means for the register

- Close DRF-8, 11, 13 (PTI side), 14, 22, 23, 31 and 37 as built or answered.
- Reframe DRF-33 and DRF-D11 as a definition decision: keep model A, or adopt the workbook's LTP A/B delta.
- DRF-12 is built on the branch and closes after merge.
- No code changed in this verification.
