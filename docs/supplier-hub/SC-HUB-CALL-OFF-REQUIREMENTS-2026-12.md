# SC Hub call-off requirements: ROP need date, several POs, deliveries, batch data before the ASN, no tolerance

| | |
|---|---|
| Version | 1.10, 2026-12-29 (capacity has no weekly deadline: CLO-6 BR-01 and AC-01). Previous: 1.9, 2026-12-29 (2 more answers of the owner on PO On Hold: which date is the PO end date, and the supplier's choice applies on the day it is made: CLO-7 BR-04, AC-07 and AC-08). Previous: 1.8, 2026-12-29 (2 more answers of the owner: the default need date on What to order, CLO-1 BR-02, and a PO line that the supplier rejected no longer counts as supply, CLO-7 BR-03. For PO On Hold, CLO-7 BR-04, that is a proposal). Previous: 1.7, 2026-12-29 (2 more answers of the owner: the events that add PTI's part of the event stock to ROP Fisik, CLO-8 BR-04, and a protection buffer that is switched off also leaves ROP Order, CLO-8 BR-06). Previous: 1.6, 2026-12-29 (the owner's wish for a breakdown of the call-offs on their way: CLO-7 BR-03, AC-05 and AC-06, and the open quantity of a PO with one delivery). Previous: 1.5, 2026-12-29 (the owner's answers on the 2 points that 1.4 left open: call-offs on their way count in the PR quantity, CLO-7 BR-03, and the supplier gets 14 days to choose for a PO that is already on hold, CLO-7 BR-04). Previous: 1.4, 2026-12-29 (the owner's answers on the build prompts: no call-off without an open PO, and the quantity of the suggested new PO comes from ROP Order: CLO-2 BR-04, CLO-5 BR-02 and CLO-7 BR-03. Expected leftover before the PO end date, and the grace of a PO that already ended: CLO-7 BR-04). Previous: 1.3, 2026-12-29 (later answers of the same day. The suppliers of one material share PTI's max stock: CLO-8 BR-03. PTI's part of event stock raises ROP Fisik: CLO-8 BR-04. The run-out of a blanket PO recommends no new PO: CLO-7 BR-03. A second publication does not move the Wednesday deadline: CLO-6 BR-01). Previous: 1.2, 2026-12-29 (the owner's answers of that day: CLO-7 BR-03 and BR-04, CLO-8 BR-03 and BR-04. CLO-Q5 is closed). Previous: 1.1, 2026-12-28 (batch data moves from the confirmation to before the ASN: CLO-4 and CLO-5 BR-03. A quantity that no open PO covers recommends no PR: CLO-2 BR-04. The stock update moves from Thursday to Tuesday: CLO-6. New: CLO-7 and CLO-8). Previous: 1.0, 2026-12-28 |
| Status | Rules marked [Owner, 2026-12-28] or [Owner, 2026-12-29] are confirmed by the owner. Rules marked [Proposed] are not. The backlog holds the build status (BL-460 to BL-466, BL-481 to BL-484 and BL-486) |
| Sources | The owner's 8 call-off notes (2026-12-28, in Indonesian, section 1) and the owner's answers of the same day to 9 points. Version 1.1: the owner's later answers of the same day. Versions 1.2 to 1.10: the owner's answers of 2026-12-29 |
| Covers | CLO-1 to CLO-8. Amends REQ-E09-01, REQ-E09-03, REQ-E07-04, REQ-E08-02, REQ-E08-04, REQ-E08-08, CR-05, MR-1, MR-7, DRC-2, DRC-4, DRC-8, DRC-9c, DRC-10, DRC-13, AIB-1, CAP-9, CAP-12, DRF-33, MFU-3, PEX-5, PEX-7, PEX-8, PEX-13, PSC-1, PSC-4, PSC-6 and SMD-4 |
| Build | The portal follows as separate work [Owner, 2026-12-28] |

## 1. The owner's notes

| Note | English | Original | Requirement |
|---|---|---|---|
| 1 | Detail the flow for generating call-off recommendations: the mechanism, the flow from Order Confirmation to call-off, and how several call-offs are generated and managed | Mendetailkan flow generate Call-off recommendation, meliputi: mekanisme generate Call-off recommendation; flow dari Order Confirmation hingga Call-off; mekanisme generate dan pengelolaan multiple Call-offs | CLO-1, CLO-5 |
| 2 | The default need date in a call-off uses ROP, not the forecast | Default need date pada Call-off menggunakan ROP, bukan forecast | CLO-1 |
| 3 | One call-off can cover items from more than one PO | Satu Call-off dapat mencakup item dari lebih dari satu PO | CLO-2 |
| 4 | Make sure the PO allocation logic is defined, including which PO fulfils a call-off and the quantity limit from the PO | Memastikan logic PO allocation, termasuk penentuan PO yang digunakan untuk memenuhi Call-off dan batasan quantity berdasarkan PO | CLO-2 |
| 5 | One call-off can cover several deliveries | Satu call off bisa mencakup beberapa pengiriman | CLO-3 |
| 6 | Inbound delivery information, such as manufacturing date and batch number, is filled in at call-off confirmation | Informasi Inbound Delivery, seperti manufacturing date dan batch number, diisi pada saat Call-off Confirmation | CLO-4, changed by the owner's later answer: before the ASN |
| 7 | The tolerance rule can be removed because it is no longer relevant | Tolerance rule dapat dihapus karena sudah tidak relevan | CLO-4 |
| 8 | The system allows several ASNs for one call-off. The operating SOP is 1 call-off = 1 ASN | Secara sistem, satu Call-off dapat memiliki multiple ASN. Namun, secara operasional, SOP yang digunakan adalah 1 Call-off = 1 ASN | CLO-3 |

## 2. Flow from order confirmation to goods receipt

1. SUP confirms the PO (REQ-E07-02). Its open quantity becomes available for call-offs.
2. The hub compares PTI SOH with ROP Fisik on every PTI SOH update (DRC-13 BR-04).
3. At or below ROP Fisik, the hub drafts a call-off: quantity (DRC-13 BR-06), need date (CLO-1), PO lines (CLO-2).
4. MP edits, dismisses or releases the draft. MP can also create a call-off or a series at any time (CLO-5).
5. SUP confirms the quantity and date within 1 working day (CLO-4). A change waits for MP.
6. When the product is ready, SUP adds the batch number and manufacturing date (CLO-4). The call-off is then ready to ship.
7. SUP ships and submits the ASN, pre-filled from the call-off (CLO-3, CLO-4).
8. PTI receives the goods. The receipt closes the delivery and raises PTI SOH, which step 2 reads again.

## 3. Requirements

### CLO-1 Need date from ROP

- BR-01. The default need date = the day PTI SOH is projected to reach ROP Fisik + the replenishment cycle f (DRC-14). When SOH is already at or below ROP Fisik, it is today + f. [Owner, 2026-12-28]
- BR-02. The default applies to every way of creating a call-off: the automatic draft, a draft from What to order, a call-off from Stock simulation, a manual call-off, and the first call-off of a series. The forecast week is no longer the default. MP can edit the date. [Owner, 2026-12-28] **Amended 2026-12-29:** on What to order, the default is the later of 2 dates: the date from BR-01, or the Monday of the recommended week. The other 4 ways keep the date from BR-01. [Owner, 2026-12-29] The form says which of the 2 dates it used. A call-off that closes a gap on that page follows the same rule, with the Monday of the gap week. [Proposed] Without a date from BR-01, the date stays empty (BR-04).
- BR-03. The projection starts from PTI SOH, adds released call-offs not yet received on their agreed dates, and subtracts the daily demand that ROP Fisik uses (DRC-10). [Proposed]
- BR-04. With no ROP Fisik or no f for the material, the need date is empty, the form says which figure is missing, and MP enters the date. [Proposed]
- AC-01. SOH 900, ROP Fisik 1,000, f 2 days, today 2026-12-28: the need date is 2026-12-30. [Owner, 2026-12-28]
- AC-02. SOH 1,600, ROP Fisik 1,000, demand 100 per day, f 2 days, no incoming goods, today 2026-12-28: SOH reaches 1,000 on 2027-01-03, so the need date is 2027-01-05. [BR-01, BR-03]
- AC-03. PK-PETB-8802 has 5 recommended orders on What to order. The date from BR-01 is 2026-09-08 for each of them. Their need dates are the Mondays of the recommended weeks: 2026-12-21, 2027-01-04, 2027-01-18, 2027-02-01 and 2027-02-15. [BR-02]
- AC-04. The recommended week starts on Monday 2026-09-07, and the date from BR-01 is 2026-09-08: the need date is 2026-09-08. A manual call-off for the material also gets 2026-09-08. [BR-02]

### CLO-2 Several PO lines, and PO allocation

- BR-01. A call-off belongs to 1 supplier and has 1 or more lines. Each line names 1 material, 1 PO line and 1 quantity. Different suppliers always get separate call-offs. This replaces "a call-off belongs to an umbrella PO" (REQ-E09-03 BR-01). [Owner, 2026-12-28]
- BR-02. The quantity for a material is allocated to the oldest open PO line of that supplier and material, then to the next oldest. [Owner, 2026-12-28]
- BR-03. A line cannot exceed the remaining quantity of its PO line (CR-04). The limit is checked per line, at draft and again at release. [Owner, 2026-12-28]
- BR-04. When the open PO lines do not cover the quantity, the hub shows the missing quantity to MP. The call-off neither creates nor recommends a PR for it: ROP Order decides the PR (CLO-7 BR-03). This replaces version 1.0 of this rule. [Follows from the owner's decision of 2026-12-28 on CLO-7 BR-03] **Amended 2026-12-29:** a call-off cannot exist without an open PO line, and holds only what the open PO lines cover. The form suggests a new PO. Its quantity is the PR quantity from ROP Order (CLO-7 BR-03), which holds the need over the lead time. It is not the missing quantity. [Owner, 2026-12-29] The form shows both figures and the parts of the calculation. With a PR quantity of 0, it says that ROP Order needs no new PO now. [Proposed]
- BR-05. A remainder on the same supplier's next PO line is a second line on the same draft, not a second draft. This amends DRC-13 BR-07. A remainder on another supplier's PO line stays a separate draft. [Owner, 2026-12-28; the other-supplier part is Proposed]
- BR-06. MP can change the PO line that a draft uses, with a reason. [Proposed]
- BR-07. The automatic draft covers 1 material. MP can combine drafts of the same supplier into 1 call-off; its need date is the earliest of the combined drafts. [Proposed]
- AC-01. PO A (older) has 1,200 left and PO B has 5,000 left. A call-off for 2,000 has 2 lines: 1,200 on PO A and 800 on PO B. [BR-02, BR-03, BR-05]
- AC-02. PO A has 1,200 left and there is no other open PO line. The draft has 1 line for 1,200 and shows 800 as not covered. [BR-04]
- AC-04. Need over the lead time 500, safety order 150 and buffers 60 give ROP Order 710. With stock 200, open PO 300, no call-off on its way and no open PR, a call-off of 1,100 has 1 line for 300. The form shows 800 as not covered and suggests a new PO of 210. [BR-04]
- AC-03. A line for 1,201 on PO A is refused, and the message names the PO line and the 1,200 that remain. [BR-03]

### CLO-3 Deliveries and ASNs

- BR-01. A call-off can hold several deliveries, each with a date and a quantity per line. [Owner, 2026-12-28]
- BR-02. Each delivery has its own ASN. The hub does not limit the number of ASNs per call-off. [Owner, 2026-12-28]
- BR-03. The operating SOP is 1 call-off = 1 delivery = 1 ASN. The form starts with 1 delivery, and a split is the exception. The SOP is guidance, not a system block. [Owner, 2026-12-28; the starting value is Proposed]
- BR-04. An ASN for a call-off with lines on several POs carries all of those lines. [Owner, 2026-12-28]
- BR-05. SAP requires 1 PO per inbound sequence (AIB-1 BR-03). Such an ASN therefore has 1 sequence per PO, and SAP creates 1 inbound delivery per sequence. This amends "one sequence = one ASN" (AIB-1 BR-04). [Owner, 2026-12-28; IT to confirm the SAP side]
- BR-06. On time and in full are read per delivery against its agreed date and quantity. A call-off counts in OTIF only when all its deliveries do. [Proposed]
- AC-01. A call-off with deliveries of 1,000 on 12 January and 1,000 on 14 January accepts 2 ASNs, 1 for each. [BR-01, BR-02]
- AC-02. A new call-off opens with 1 delivery. [BR-03]

### CLO-4 Confirmation, batch data before the ASN, and no tolerance

- BR-01. SUP confirms the quantity and date of every line. Batch data is not needed to confirm. This replaces version 1.0 of this rule. [Owner, 2026-12-28]
- BR-02. Batch number and manufacturing date are required on every line before an ASN can be created. The product must exist when they are entered. There is no planned date. [Owner, 2026-12-28]
- BR-03. Batch data is added after the confirmation is accepted, per delivery. The call-off then reads Ready to ship. A line can have several batches, and their quantities add up to the line's quantity in that delivery. Expiry date is required for a shelf-life relevant material (REQ-E07-04 BR-12). [Proposed] **Amended 2026-12-28:** when the supplier ships less, the batch quantities add up to the quantity that is shipped, and MP decides on the rest [Owner, 2026-12-28; OAG-5 BR-05].
- BR-04. The batch is picked from the supplier's declared stock, or typed and marked "not in declared stock", as on the ASN today (REQ-E07-04 BR-06 to BR-09). The ASN is pre-filled from the call-off. A batch changed before the ASN is submitted needs a reason that MP sees. [Proposed]
- BR-05. There is no tolerance. A confirmation that equals the requested quantity and date is accepted automatically. Any other quantity or date, higher or lower, earlier or later, waits for MP approval. CR-05 is retired. [Owner, 2026-12-28]
- BR-06. The settings `callOff.overPct` and `callOff.earlyAllowanceDays` are retired. The ASN call-off check (REQ-E07-04 BR-15) warns on any difference from the agreed quantity or date. The warning still does not block. [Owner, 2026-12-28 for the retirement; the warning is Proposed]
- BR-07. The goods receipt tolerance (CR-25) and the forecast commitment tolerance (CR-21) do not change. [Owner, 2026-12-28 for CR-25; CR-21 is Proposed]
- AC-01. A confirmation of 2,000 on the need date without a batch number is accepted. An ASN for that call-off is refused until each line has a batch number and manufacturing date, and the message names the line. [BR-01, BR-02]
- AC-02. Requested 2,000: a confirmation of 2,001, of 1,999, or for a date 1 day earlier each waits for MP. A confirmation of 2,000 on the need date is accepted automatically. [BR-05]

### CLO-5 Several call-offs

- BR-01. MP can create a series from a total quantity: number of call-offs = total ÷ quantity per call-off, rounded up, spaced weekly, monthly or quarterly; the last takes the remainder (REQ-E09-01 BR-05). The first need date follows CLO-1. [Existing rule; first date Owner, 2026-12-28]
- BR-02. PO allocation runs over the series in need-date order, so a later call-off uses what the earlier ones leave. [Proposed] A call-off of the series that no open PO covers is not created, and the form suggests a new PO (CLO-2 BR-04). [Owner, 2026-12-29]
- BR-03. Each call-off of a series stays a draft until MP releases it. MP can release a call-off before the product is ready, because the batch data follows after the confirmation (CLO-4). [Owner, 2026-12-28; the draft until release is an existing rule]
- BR-04. While a draft for a material is open, the hub does not draft another one for it (DRC-13). [Existing rule]
- BR-05. A rejected or dismissed call-off returns its quantity to its PO lines. [Existing rule]
- AC-01. A total of 5,000 at 2,000 per call-off, weekly, first need date 2027-01-05, gives drafts of 2,000, 2,000 and 1,000 for 5, 12 and 19 January. [BR-01]

### CLO-6 Weekly deadlines for stock and capacity

- BR-01. The weekly capacity confirmation is due on Wednesday 23:59 WIB with the plan (PSC-1 BR-02), because the Foresight commitment needs it (REQ-E08-04 BR-11). [Owner, 2026-12-28] A second publication in the same week does not move this deadline (PSC-1 BR-02). [Owner, 2026-12-29] **Replaced 2026-12-29:** capacity has no weekly deadline. The supplier updates it only when it changes. [Owner, 2026-12-29] Each week the hub compares the last capacity figure with the demand (REQ-E08-04 BR-21). The rule on a second publication now concerns only the plan (PSC-1 BR-02).
- BR-02. The stock update, with feedstock, is due on Tuesday 23:59 WIB, so the Wednesday confirmation uses new stock. This replaces Thursday (REQ-E08-02 BR-14). [Owner, 2026-12-28]
- AC-01. The supplier home page shows Tuesday for stock and Wednesday for capacity. [BR-01, BR-02] **Amended 2026-12-29:** it shows Tuesday for stock, and no date for capacity. [Owner, 2026-12-29]

### CLO-7 Planning: safety order, order signal and PO On Hold

- BR-01. The safety order in DA week 1 is not mandatory every week. The hub calculates it (DRC-7). MP keeps, changes or removes it for the week, or follows demand sensing. ROP Order still uses the calculated value. Amends DRC-2 BR-02, and PEX-5 BR-04, PSC-1 BR-11 and PSC-4 BR-02, which repeat it. [Owner, 2026-12-28; the calculated value as the starting value is Proposed]
- BR-02. The DA page shows the safety order of the last 4 weeks, so MP sees when it is repeated. A change is stored with a reason. [Proposed]
- BR-03. ROP Order is the only source for a new PR: PR quantity = ROP Order − PTI stock − open PO − open PR, never below 0. The difference between total DA and open PO is shown to MP and does not create a PR. Amends DRC-4 BR-02 and DRC-13 BR-02. [Owner, 2026-12-28] What to order also shows only the gap and recommends no new PO. For a blanket PO that runs out, the call-off page and the alert only say when it runs out. Amends CAP-9 and CAP-12 BR-02. [Owner, 2026-12-29] The New call-off form is the exception: it suggests a new PO with this PR quantity (CLO-2 BR-04). [Owner, 2026-12-29] **Amended 2026-12-29:** PR quantity = ROP Order − PTI stock − open PO − call-offs on their way − open PR, never below 0. A call-off is on its way from its release until its goods are received. [Owner, 2026-12-29] It counts the confirmed quantity after an accepted answer, minus what was received. An overdue delivery still counts and is shown separately. Open PO is read from the PO records in every planning week. [Proposed] The page shows the quantity on its way per stage: confirmed, sent, waiting for quality control (QC) and the supplier's production. [Owner, 2026-12-29] The four stages are Not confirmed yet, Confirmed and not sent, Sent, and Waiting for QC. They add up to the total. Goods waiting for QC still count as on their way, because they are not in PTI's stock yet. Rejected goods do not count. The quantity in production is the supplier's report per material, so it is shown beside the stages and changes no quantity. [Proposed] The SAP stock figure follows QC, so goods waiting for QC are not in it. [Owner, 2026-12-29] A PO with one delivery has no open quantity after its goods receipt (OAG-1 BR-08). [Owner, 2026-12-29] A PO line that the supplier rejected no longer counts as open PO, from the moment of the rejection (OAG-2 BR-10). [Owner, 2026-12-29]
- BR-04. PO On Hold = open PO − plan not yet called off, never below 0. The plan runs from week 1 to the PO end date: DA inside the lead time, LTP A after it. Amends PSC-6 BR-03 and BR-04, and the formula in PEX-7 BR-01 that they use. [Owner, 2026-12-28] The grace period starts at the same PO end date (MFU-3 BR-07). [Owner, 2026-12-29] Up to the end date, the quantity shows as "Expected leftover", without a grace period or a decision. For an end date that has already passed, the 14 days count from that date, so an old PO can be on hold at once. [Owner, 2026-12-29] It then stays on hold, and the supplier gets 14 days from the planner's suggestion to choose (MFU-3 BR-06). The choice applies on the day the supplier makes it, and the 14 days are the maximum. [Owner, 2026-12-29] The PO end date of a PO with call-offs is its validity end date, the last day on which PTI can still call off. Without one, and for every PO with one delivery, it is the delivery date. Without a delivery date, it is the order date plus the lead time. [Owner, 2026-12-29] The delivery date is the confirmed one, else the requested one. A date from the lead time is marked as estimated. [Proposed] A PO line that the supplier rejected does not count here either (OAG-2 BR-10). [Proposed]
- BR-05. With several POs, the plan goes to the PO with the earliest end date first. Without an end date, the lead time is used and the figure is marked (BR-04). [Proposed]
- AC-01. LTP A 1,000, 1,000, 1,200 and 800 with a calculated safety order of 500: total DA is 4,500, or 4,000 when MP sets the safety order to 0. [BR-01]
- AC-02. ROP Order 710, stock 200, open PO 300, no call-off on its way and no open PR: the PR quantity is 210. [BR-03]
- AC-03. Ordered 470,000, called off 208,000, plan up to the PO end date 300,000: PO On Hold is 170,000. [BR-04]
- AC-04. ROP Order 710, stock 200, open PO 300 and 100 on its way: the PR quantity is 110. After the release of a call-off of 50, open PO is 250, 150 is on its way, and the PR quantity stays 110. [BR-03]
- AC-05. ROP Order 710, stock 200 and open PO 100, with 100 not confirmed yet, 80 confirmed and not sent, 60 sent and 40 waiting for QC: 280 is on its way, and the PR quantity is 130. [BR-03]
- AC-06. QC approves the 40 and the stock rises to 240: 240 is on its way, and the PR quantity stays 130. When QC rejects the 40, the stock stays 200 and the PR quantity is 170. [BR-03]
- AC-07. A PO with call-offs has the delivery date 2026-08-10 and the validity end date 2026-12-31: a leftover is on hold from 2027-01-15. Without the validity end date, it is on hold from 2026-08-25. [BR-04]
- AC-08. A PO is on hold, and the planner suggests an option on 2026-08-31. The supplier chooses on 2026-09-02: the choice applies on 2026-09-02. Without a choice, the suggestion applies on 2026-09-14. [BR-04]

### CLO-8 Stock and capacity rules

- BR-01. Free to call off subtracts only call-offs that are confirmed and not yet shipped. A released call-off without an answer is not subtracted. Its quantity is shown next to the free quantity. [Owner, 2026-12-28; the display is Proposed]
- BR-02. PTI stock is compared as one total per material, because all of it is held in one plant (DRC-13 BR-05). [Owner, 2026-12-28]
- BR-03. Max stock is separate master data. It is entered and adjusted by hand, and is no longer calculated from ROP Fisik. This replaces the max stock formula in DRC-10. The minimum delivery quantity decides the size of a delivery, also above max stock (DRC-13 BR-03). [Owner, 2026-12-28] This is PTI's max stock, one value per material. MP maintains it and collects the first values. PO On Hold reads this value, not the typed "Max PTI" (PEX-8 BR-03). The suppliers of one material share it, so the room under it counts once per material. Until a value is entered, the calculated value is used and marked "Calculated, not yet set". That is an exception to "N/A" with the reason (SMD-4 BR-02). [Owner, 2026-12-29] The supplier's max stock stays as it is, kept by Procurement. Each value of PTI has a start date, a reason and a history. [Proposed]
- BR-04. The stock for a season or event can be kept by PTI, by the supplier or by both. MP sets the split per material. [Owner, 2026-12-28] MP can set one split per event. [Proposed] Season or event stock does not change max stock, but MP sees a warning when ROP Fisik goes above it. This replaces "Max stock include festive" in the team's workbook (DRF, section 2). The PTI part is added to ROP Fisik during the event. [Owner, 2026-12-29] The events are Chinese New Year (CNY), Typhoon and the Ramadan festive period. This is a first version, which the owner may adjust after use. [Owner, 2026-12-29] CNY and Typhoon use their windows in the event calendar (PSC-4 BR-07). The festive period runs from the hub week of the first day of Ramadan to the hub week of Lebaran. ROP and the buffers are calculated per hub week, so whole months (DRC-B28) do not fit here. When events overlap, PTI's part counts once, because there is one strategic buffer per supplier and material in a week. When their splits differ, the highest PTI percentage counts. [Proposed] These windows do not change when ROP Order adds the strategic buffer (PSC-4 BR-06). The calculated max stock leaves this part out, so an event does not raise it. [Proposed]
- BR-05. The risk class describes the supplier's stock. [Owner, 2026-12-28]
- BR-06. Protection buffer = (average LTP B − average LTP A) × cover weeks, never below 0, on every page, also on Capacity. This closes BL-423. [Owner, 2026-12-28] When MP switches it off for a material, ROP Order leaves it out too (PEX-13 BR-05). [Owner, 2026-12-29]
- BR-07. An open alert is not raised a second time. Alerts are grouped by supplier. A week with capacity below demand needs a reason. A file row for a material that is not assigned to the supplier is refused. [Owner, 2026-12-28]
- AC-01. Supplier available stock 8,300, confirmed call-offs 3,000, and 1 released call-off of 1,000 without an answer: free to call off is 5,300, and 1,000 is shown as waiting. [BR-01]

## 4. Open items

| ID | Item | Waits on |
|---|---|---|
| CLO-Q1 | The owner decided on 2026-12-28: one ASN, with 1 sequence and 1 SAP inbound delivery per PO (CLO-3 BR-05). IT still confirms that the SAP upload (ZWME021) accepts it | IT |
| CLO-Q2 | The [Proposed] rules above | Owner |
| CLO-Q3 | The source of demand sensing, and how it reaches the hub (CLO-7 BR-01) | Owner |
| CLO-Q4 | Which SAP date is the PO end date (CLO-7 BR-04). The grace period starts at the same date (MFU-3 BR-07). **Answered in part 2026-12-29 (owner):** the validity end date for a PO with call-offs, and the delivery date for every other PO. IT still confirms the SAP field, and that it is filled for the POs with call-offs | IT |
| CLO-Q5 | Who maintains PTI's max stock (proposal: the Material Planner), and who collects the first values (CLO-8 BR-03). **Answered 2026-12-29 (owner):** the Material Planner does both | Closed |
