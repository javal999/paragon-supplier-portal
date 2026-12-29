# SC Hub order, ASN and goods receipt requirements: two PO routes, line rejection, ASN sequence and cancellation, CFOT, search

| | |
|---|---|
| Version | 1.5, 2026-12-29 (OAG-6 BR-09 to BR-11: CFOT in 3 cases, and a note at BR-07). Previous: 1.4, 2026-12-29 (OAG-2 BR-10 and OAG-3 BR-04: a rejected line stops counting as supply at the rejection). Previous: 1.3, 2026-12-29 (OAG-1 BR-06 and BR-08: a PO with one delivery closes after its receipt). Previous: 1.2, 2026-12-29 (OAG-1 BR-07: no call-off on a PO with one delivery). Previous: 1.1, 2026-12-29 (OAG-3 BR-02: "New PO" links to the PR from ROP Order). Previous: 1.0, 2026-12-28 |
| Status | Rules marked [Owner, 2026-12-28] or [Owner, 2026-12-29] are confirmed by the owner. Rules marked [Proposed] are not. The backlog holds the build status (BL-472 to BL-480 and BL-485) |
| Sources | The minutes of the SC Hub meeting of 2026-12-23 (section 1) and the owner's answers of 2026-12-28 to 9 points and 7 ASN rules. Versions 1.1 to 1.5: the owner's answers of 2026-12-29 |
| Covers | OAG-1 to OAG-7. Amends REQ-E07-01, REQ-E07-02, REQ-E07-04, REQ-E07-06, REQ-E10-01, CR-10 and AIB-1 |
| Not covered | The call-off notes of the same meeting. They are in `SC-HUB-CALL-OFF-REQUIREMENTS-2026-12.md` (CLO-1 to CLO-6) |
| Build | The portal follows as separate work, BACKLOG BL-472 to BL-480 and BL-485 |

## 1. The meeting's notes

| Note | Requirement |
|---|---|
| Merge Order Collaboration from two versions. Remove Create ASN from the order page and send the supplier to Call-offs first | OAG-1 |
| Procurement and the Material Planner are told when a PO line is rejected or deleted. SAP treats the line as delivered, so no goods receipt follows. SC Hub still shows every item, with a flag that it is not processed | OAG-2 |
| The Material Planner gets only a summary of PO changes, in its own menu, and decides the follow-up: a new PO or move demand | OAG-3 |
| The ASN sequence is not filled in by hand | OAG-4 |
| The batch number is carried automatically to Create ASN. A call-off can have several ASNs | CLO-3 and CLO-4 |
| Define the fallback and cancellation flow of an ASN | OAG-5 |
| CFOT compares the requested call-off with the confirmed call-off | OAG-6 |
| Search goods receipts by GR number and PO number. Search by item on the relevant tables | OAG-7 |

## 2. Requirements

### OAG-1 Two routes from PO to ASN

- BR-01. A PO follows one of two routes. **One delivery:** 1 PO gives 1 ASN. It covers indirect procurement and some direct procurement. **Call-offs:** 1 PO gives several ASNs, based on its confirmed call-offs. [Owner, 2026-12-28]
- BR-02. The SAP document type sets the route. MRP and Direct Material use call-offs. Every other type uses one delivery. [Proposed]
- BR-03. Procurement can switch a PO from call-offs to one delivery, with a reason, before its first call-off is released. [Proposed]
- BR-04. A PO without a document type uses call-offs when it has a released call-off, else one delivery. [Proposed]
- BR-05. Route call-offs: no order-level control offers Create ASN. The supplier sees "Go to call-offs" and creates the ASN from a confirmed call-off. This amends REQ-E07-04 AC-01. [Meeting 2026-12-23; the text is Proposed]
- BR-06. Route one delivery: Create ASN stays on the order page. It disappears after 1 active ASN. It returns when that ASN is cancelled, or when PTI rejected the whole receipt. A missing quantity does not bring it back (BR-08). [Proposed]
- BR-07. The hub refuses a call-off on a PO with one delivery, also from the automatic draft. [Owner, 2026-12-29] This holds when the document type or Procurement's switch sets the route. A PO without a document type still takes its first call-off. Its route is then call-offs (BR-04). The switch is refused while a draft call-off on the PO is open. [Proposed]
- BR-08. A PO with one delivery closes after its goods receipt, also when less arrived than was ordered. The rest is not used, and it no longer counts as open PO. [Owner, 2026-12-29] For these POs, this replaces the answer of 2026-11-02 that a missing quantity reopens (GR-1, BL-71). A PO on the call-off route keeps that answer. The hub counts the PO as finished from the receipt, before quality control ends, and for all its lines. A receipt that PTI rejected as a whole does not finish it. The ASN form tells the supplier which quantity will not be used. SAP closes the PO itself. [Proposed]
- AC-01. A confirmed MRP PO offers "Go to call-offs" and no Create ASN, on every page. An ASN without a call-off on it is refused. [BR-02, BR-05]
- AC-02. A confirmed Capex PO offers Create ASN. After its ASN is submitted, it does not. After that ASN is cancelled, it does. [BR-02, BR-06]
- AC-03. After the first released call-off, the switch to one delivery is refused. [BR-03]
- AC-04. A draft and a release of a call-off on a Capex PO are refused, and the message names the PO. The automatic draft uses the next open PO on the call-off route. [BR-07]
- AC-05. A PO with one delivery has 15,000 ordered. After a receipt of 8,000, its open quantity is 0, 7,000 shows as not used, and no ASN can be created. [BR-08]

### OAG-2 A supplier rejects a PO line

- BR-01. A supplier can reject 1 or more lines of a PO, each with a reason. The other lines go on as normal. [Owner, 2026-12-28]
- BR-02. When every line is rejected, the supplier rejects the whole PO instead (REQ-E07-02 BR-06). [Proposed]
- BR-03. Procurement approves or refuses the rejection. The Material Planner is informed. [Owner, 2026-12-28]
- BR-04. Refused: the line returns to the supplier with Procurement's comment, for a new answer. [Owner, 2026-12-28]
- BR-05. Approved: the line is closed. Procurement gives a reason of at least 15 characters. [Owner, 2026-12-28 for the closing; the length is from the owner's Epic 4 document]
- BR-06. A closed line stays visible with the flag "Closed, no further action". It cannot be called off, shipped or received. [Owner, 2026-12-28]
- BR-07. SAP marks a closed line "delivery completed", so SAP expects no goods receipt. IT builds the message to SAP. [Meeting 2026-12-23]
- BR-08. While a rejection waits for Procurement, the line cannot be called off or shipped. [Proposed]
- BR-09. When PTI sends the supplier's counter-offer back, the supplier answers every line again, and the earlier line rejection is no longer in force. [Proposed]
- BR-10. A rejected line stops counting as supply as soon as the supplier rejects it, not when Procurement approves the rejection. When Procurement refuses the rejection, the line counts again. This holds for the open PO in demand anticipation and for the PR quantity (CLO-7 BR-03). [Owner, 2026-12-29] It also holds for PO On Hold (CLO-7 BR-04), blanket POs that run out (CAP-9) and Feedstock reconcile (DRC-15a). [Proposed]
- AC-01. A supplier confirms line 1 and rejects line 2: the PO is confirmed, line 1 can be called off or shipped, and line 2 waits for Procurement. [BR-01, BR-08]
- AC-02. A rejected line without a reason is refused. [BR-01]
- AC-03. After approval, a call-off, an ASN and a receipt on the line are refused, and the line still shows with its flag. [BR-06]
- AC-04. PO-2026-00129 has 10,000 of PK-PETB-8801 and 10,000 of PK-PETB-8802. The other open PO of PK-PETB-8802 is 38,000, and its total DA is 83,900. The supplier confirms the first line and rejects the second: open PO stays 38,000, and the gap to total DA is 45,900. After Procurement refuses the rejection, open PO is 48,000 and the gap is 35,900. [BR-10]

### OAG-3 "PO changes" for the Material Planner

- BR-01. A new menu lists each rejected or deleted PO line with its PO, supplier, material, quantity, need date and reason. [Owner, 2026-12-28]
- BR-02. The planner records 1 follow-up per line: New PO, Move demand or No action. [Owner, 2026-12-28] **Amended 2026-12-29:** "New PO" only links to the PR from ROP Order (CLO-7 BR-03), so the same quantity is not ordered twice [Owner, 2026-12-29].
- BR-03. The menu records the decision. It does not create a PO or move demand. A PO is created in SAP. [Proposed]
- BR-04. A line appears after Procurement approved its rejection. [Proposed] Its quantity leaves the supply earlier, when the supplier rejects the line (OAG-2 BR-10). [Owner, 2026-12-29]
- BR-05. Lines deleted in SAP appear once the SAP feed carries the deletion. [Proposed; IT]
- AC-01. An approved rejection of 20,000 pieces appears as "To decide". After the planner records Move demand, it is listed as decided, with the time. [BR-01, BR-02]

### OAG-4 ASN sequence number

- BR-01. The hub assigns the ASN sequence number when the supplier submits the ASN. The supplier can read it and cannot change it. This replaces "the supplier enters the sequence" (AIB-1 BR-04, AIB-D1). [Owner, 2026-12-28; the moment of assignment is Proposed]
- BR-02. The next number is the highest number of that supplier plus 1. The number of a cancelled ASN is never used again. [Proposed]
- BR-03. The Surat Jalan number stays the External ID, and the supplier still enters it (AIB-1 BR-01). [Existing rule]
- AC-01. An ASN with number 12 is cancelled. The next submitted ASN has number 13. [BR-02]

### OAG-5 ASN cancellation and fallback

- BR-01. A supplier can cancel an ASN until the goods are in transit, with a reason. [Owner, 2026-12-28]
- BR-02. A submitted ASN is not edited. The supplier cancels it and creates a new one. [Owner, 2026-12-28]
- BR-03. After a cancellation, the quantity returns to the call-off, which needs an ASN again. The batch data stays. For a PO with one delivery, the quantity returns to the PO. [Owner, 2026-12-28; the PO part is Proposed]
- BR-04. The Material Planner sees the cancellation and its reason. [Owner, 2026-12-28]
- BR-05. When the supplier ships less, the ASN carries the real quantity, and the planner decides on the rest. [Owner, 2026-12-28]
- BR-06. When SAP refuses an ASN, the ASN stays in the hub with the error and can be sent again. [Owner, 2026-12-28; waits on the send to SAP, BL-349]
- BR-07. Once the goods are in transit, the supplier contacts PTI, and the difference is recorded at goods receipt. [Owner, 2026-12-28]
- BR-08. Starter reasons: transport, wrong quantity, wrong date, quality, wrong document details, other. ADM maintains the list. [Proposed]
- AC-01. A cancellation without a reason is refused. A cancellation of an ASN in transit is refused. [BR-01]
- AC-02. A call-off for 10,000 was marked as shipped. After its ASN is cancelled, it is not dispatched any more, 10,000 are open, and it needs an ASN. [BR-03]

### OAG-6 CFOT per call-off

- BR-01. CFOT = quantity confirmed for the requested date ÷ quantity requested, per call-off. This replaces REQ-E10-01 BR-01 and BR-05. [Owner, 2026-12-28]
- BR-02. A rejected call-off, or one without an answer by its deadline, counts 0. [Owner, 2026-12-28]
- BR-03. OTIF still measures delivery (REQ-E10-01 BR-02, BR-06). [Owner, 2026-12-28]
- BR-04. A quantity confirmed for an earlier date counts. A quantity above the request does not raise CFOT above 100%. A call-off still inside its confirmation deadline is left out. [Proposed]
- BR-05. A PO with one delivery uses the same formula on the PO: confirmed for the requested date ÷ ordered. [Proposed]
- BR-06. A supplier's CFOT is weighted by quantity over the call-offs and POs whose requested date falls in the period. [Proposed]
- BR-07. The supplier's latest answer counts, also while it waits for PTI. An answer that PTI sent back does not count. When PTI accepts a later date, the request does not change, so that quantity counts 0. When PTI itself changes the request, the new date is the requested date. [Proposed] **Amended 2026-12-29:** BR-09 and BR-10 are the exceptions. [Owner, 2026-12-29]
- BR-08. A rejected or closed PO line stays in the calculation: its ordered quantity is requested, and 0 is confirmed. [Proposed]
- BR-09. PTI asks for a delay because the LTP dropped (DRC-5). Until the supplier answers, the earlier confirmation counts against the old need date. This holds also after the answer deadline. [Owner, 2026-12-29]
- BR-10. PTI returns a counter-offer on a PO. The PO is left out until the new answer deadline. After that deadline it counts 0, until the supplier answers. [Owner, 2026-12-29]
- BR-11. The hub confirms a PO On Hold call-off itself. That confirmation is left out. When PTI changes the call-off later, it counts like any other call-off. [Owner, 2026-12-29] While a delay of BR-09 waits on such a call-off, the call-off is left out [Proposed].
- AC-01. Requested 10,000 on 12 January. Confirmed 8,000 for 12 January and 2,000 for 19 January: 80%. Confirmed 10,000 for 19 January: 0%. [BR-01]
- AC-02. Confirmed in full and delivered late: CFOT 100%, and OTIF counts 0. [BR-01, BR-03]

### OAG-7 Search

- BR-01. The supplier can search goods receipts by GR number and PO number, as PTI can today. [Meeting 2026-12-23]
- BR-02. Every table of orders, call-offs, shipments and goods receipts can be searched by item: material code, material name or the supplier's trade name. [Meeting 2026-12-23; the list of tables is Proposed]
- AC-01. A PO number shows only that PO's receipts. [BR-01]
- AC-02. A material code on Shipments & ASN shows only the ASNs with a line of that material. [BR-02]

## 3. Open items

| ID | Item | Waits on |
|---|---|---|
| OAG-Q1 | How the hub knows the route of a PO (OAG-1 BR-02 to BR-04) | Owner |
| OAG-Q2 | SAP sends the PO document type to the hub. The PO interface (MMI002) does not carry it today. **Answered 2026-12-29 (owner):** SAP can send it. IT still adds the field and gives the type codes | IT |
| OAG-Q3 | SAP receives "delivery completed" for a closed line, and sends deleted PO lines | IT |
| OAG-Q4 | How a cancelled ASN removes the inbound delivery in SAP | IT |
| OAG-Q5 | The Reliability page has its own CFOT, by PO line. It needs the new definition or another name | Owner |
| OAG-Q6 | The meeting asked for a middle ground between the portal and Mas Vergie's prototype. The prototype is not yet compared. OAG-1 to OAG-3 can change | Owner |
| OAG-Q7 | The other [Proposed] rules above | Owner |
