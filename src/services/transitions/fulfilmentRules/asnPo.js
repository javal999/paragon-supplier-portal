// ────────────────────────────────────────────────────────────────────────────
// BL-462c (CLO-3 BR-04, BR-05, task 13C) — an ASN for a call-off with lines on
// several POs. TWO pure rules:
//   · `asnLinesForPo` — which lines of an ASN belong to a PO. A line carries
//     `poReference` when the ASN covers several POs; a line without it belongs
//     to the ASN's header `poReference` (a one-PO ASN is stored as before).
//   · `asnPoSequences` — one sequence number per PO, all for the same Surat
//     Jalan. BL-466 (IT confirms SAP accepts 1 ASN with several sequences)
//     changes this one function. A one-PO ASN keeps its header `sequence`.
//
// PURE: no store, no clock.
// ────────────────────────────────────────────────────────────────────────────

/**
 * A sequence entry as the ASN stores it.
 * @typedef {{ readonly poNumber: string; readonly sequence: string }} PoSequence
 */

/**
 * The least an ASN must carry for these rules: its header PO, its sequence
 * (single PO) or sequence list (several POs), and its lines.
 * @typedef {{
 *   readonly poReference?: string;
 *   readonly sequence?: string;
 *   readonly sequences?: readonly { readonly poNumber: string; readonly sequence?: string }[];
 *   readonly lineItems?: readonly { readonly poReference?: string }[];
 * }} AsnPoSource
 */

/** @param {unknown} v @returns {string} */
const text = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * The PO a line belongs to: its own `poReference`, else the ASN's header PO.
 * @param {AsnPoSource} asn
 * @param {{ readonly poReference?: string }} line
 * @returns {string}
 */
export const asnLinePoNumber = (asn, line) => text(line.poReference) || text(asn.poReference);

/**
 * BL-462c — the lines of an ASN that belong to a PO. One-PO ASNs keep every
 * line on their header PO; a several-PO ASN gives each PO its own lines. THE
 * ONE function every per-PO read (open quantity, receipt comparison, shipped
 * figure, order summary) asks.
 * @template {{ readonly poReference?: string }} L
 * @param {{ readonly poReference?: string; readonly lineItems?: readonly L[] }} asn
 * @param {string} poNumber
 * @returns {L[]}
 */
export function asnLinesForPo(asn, poNumber) {
  const wanted = text(poNumber);
  if (wanted === '') return [];
  return (asn.lineItems ?? []).filter((line) => asnLinePoNumber(asn, line) === wanted);
}

/**
 * Every PO the ASN carries lines of, in line order (the header PO when it has
 * no lines). A one-PO ASN gives its header PO only.
 * @param {AsnPoSource} asn
 * @returns {string[]}
 */
export function asnPoNumbers(asn) {
  /** @type {string[]} */
  const out = [];
  for (const line of asn.lineItems ?? []) {
    const po = asnLinePoNumber(asn, line);
    if (po !== '' && !out.includes(po)) out.push(po);
  }
  if (out.length === 0) {
    const header = text(asn.poReference);
    if (header !== '') out.push(header);
  }
  return out;
}

/**
 * Whether the ASN carries lines of this PO (or, with no lines recorded, its
 * header PO is this PO).
 * @param {{ readonly poReference?: string; readonly lineItems?: readonly { readonly poReference?: string }[] }} asn
 * @param {string} poNumber
 * @returns {boolean}
 */
export function asnCoversPo(asn, poNumber) {
  const wanted = text(poNumber);
  if (wanted === '') return false;
  if ((asn.lineItems ?? []).length === 0) return text(asn.poReference) === wanted;
  return asnLinesForPo(asn, wanted).length > 0;
}

/**
 * BL-462c — each PO's sequence number, from ONE place (BL-466 may change it).
 *
 * Without `nextSequence`: the sequences the record carries — `sequences` when
 * the ASN covers several POs, else the header `sequence` for its PO.
 * With `nextSequence`: assign one distinct number per PO of the ASN, starting
 * at `nextSequence` (in PO order). The caller stores the first as `sequence`
 * and the whole list as `sequences` when there is more than one PO.
 * @param {AsnPoSource} asn
 * @param {string} [nextSequence]
 * @returns {PoSequence[]}
 */
export function asnPoSequences(asn, nextSequence) {
  if (nextSequence !== undefined) {
    const pos = asnPoNumbers(asn);
    const n = Number(nextSequence);
    const start = Number.isInteger(n) && n > 0 ? n : 1;
    return pos.map((poNumber, i) => ({ poNumber, sequence: String(start + i) }));
  }
  const stored = asn.sequences ?? [];
  if (stored.length > 0) {
    return stored.map((s) => ({ poNumber: text(s.poNumber), sequence: text(s.sequence) }));
  }
  const sequence = text(asn.sequence);
  const po = text(asn.poReference);
  return sequence === '' || po === '' ? [] : [{ poNumber: po, sequence }];
}

/**
 * One PO's sequence number on a stored ASN, or undefined.
 * @param {AsnPoSource} asn
 * @param {string} poNumber
 * @returns {string | undefined}
 */
export const asnSequenceForPo = (asn, poNumber) =>
  asnPoSequences(asn).find((s) => s.poNumber === text(poNumber))?.sequence;

/**
 * BL-462c — the header PO an ASN keeps for its lines: the given one while a
 * line is on it, else the first PO of the lines. So an ASN whose only lines are
 * on PO B is an ASN of PO B, never one of the PO its form started from.
 * @param {string} headerPo
 * @param {readonly { readonly poReference?: string }[]} lines
 * @returns {string}
 */
export function asnHeaderPo(headerPo, lines) {
  const header = text(headerPo);
  const pos = asnPoNumbers({ poReference: header, lineItems: lines });
  return pos.length === 0 || pos.includes(header) ? header : pos[0];
}

/**
 * BL-462c — the line PO fields to store: a one-PO ASN stores none (exactly as
 * before, AC-5); a several-PO ASN stores `poReference` on every line. A line on
 * another PO than the header always keeps its PO.
 * @template {{ readonly poReference?: string }} L
 * @param {string} headerPo
 * @param {readonly L[]} lines
 * @returns {L[]}
 */
export function asnLinesWithPos(headerPo, lines) {
  const pos = new Set(lines.map((l) => text(l.poReference) || text(headerPo)).filter(Boolean));
  if (pos.size === 0 || (pos.size === 1 && pos.has(text(headerPo)))) {
    return lines.map((l) => {
      if (l.poReference === undefined) return l;
      const { poReference: _drop, ...rest } = l;
      return /** @type {L} */ (rest);
    });
  }
  return lines.map((l) => ({
    ...l,
    poReference: text(l.poReference) || text(headerPo)
  }));
}
