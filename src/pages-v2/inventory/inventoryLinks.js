// ─────────────────────────────────────────────────────────────────────────────
// Inventory UX lane 2D — the one place the PTI inventory surfaces build the
// addresses of their order and simulation actions for a supplier × material
// pair: the material drawer, the PTI Alerts next step and Stock simulation.
// Each target page reads its parameters by name.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {string} supplierId
 * @param {string} materialCode
 * @returns {string} "Open stock simulation" on this pair.
 */
export const stockSimulationHref = (supplierId, materialCode) =>
  `/buyer/stock-simulation?q=${encodeURIComponent(materialCode)}&supplier=${encodeURIComponent(supplierId)}`;

/**
 * @param {string} supplierId
 * @param {string} materialCode
 * @param {string} [lineId] BL-487 — the PO line to open the form on; omitted,
 *   the page takes the pair's line with the most left to release.
 * @returns {string} "Create call-off" pre-filled with this pair.
 */
export const callOffHref = (supplierId, materialCode, lineId) => {
  const base = `/buyer/call-offs?newFor=${encodeURIComponent(supplierId)}&material=${encodeURIComponent(materialCode)}`;
  return lineId ? `${base}&line=${encodeURIComponent(lineId)}` : base;
};

/**
 * @param {string} supplierId
 * @param {string} materialCode
 * @param {number} [qty] BL-292 — the shortfall the stock simulation pre-fills;
 *   omitted (or 0) leaves the address as the other callers build it.
 * @returns {string} "Create PO request" pre-filled with this pair.
 */
export const poRequestHref = (supplierId, materialCode, qty) => {
  const base = `/buyer/purchase-requisition?new=1&supplier=${encodeURIComponent(supplierId)}&material=${encodeURIComponent(materialCode)}`;
  return typeof qty === 'number' && Number.isFinite(qty) && qty > 0 ? `${base}&qty=${qty}` : base;
};
