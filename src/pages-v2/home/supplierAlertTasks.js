import { deepLink } from '@lib/deepLink';
import { alertHref } from '@services/transitions/inventoryAlertRules';
import { oneRecordOrFiltered } from './taskTargets';
/** @import { TFunction } from 'i18next' */
/** @import { InventoryAlert, InventoryAlertRule } from '@services/data/types' */
/** @import { StockCover } from './taskSeverity' */
/** @import { UnratedTask } from './severityDisplay' */

// ─────────────────────────────────────────────────────────────────────────────
// Supplier To do: the supplier-side inventory alerts as ROWS OF THE LANES.
//
// They used to sit in a block of their own under the lanes, with a High /
// Medium / Low pill that reused the Urgent / Due soon / To review colours for
// a different meaning. Now each rule is one row of the lane it belongs to, its
// count is the open alerts of that rule, and its chip is COMPUTED by the same
// `withSeverity` as every other row (SC-01): never assigned from the alert's
// risk class here. A row whose materials have a lead time and a stock-out
// before a reorder could arrive is eligible for the top-3 red; the rest are
// grey "To review". Capacity and commitment alerts carry no cover figure, so
// they are always grey, and a grey alert row reads "To review" (nothing is due),
// not "Upcoming".
//
// `staleData` has NO row on purpose: the weekly stock update row (manual
// supplier) and the "Stock figures to update" row (API supplier) fire on the
// same predicate, `stockFreshness(p) !== 'current'`, and already say so.
//
// The rules that get a row are an ALLOWLIST. The read already narrows a
// supplier to its own rules (`PTI_ONLY_RULES`), and a rule added later gets no
// row here until someone decides its lane.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * `lane`:  The Home lane the row is filed under.
 * `page`:  The page the row opens when it counts more than one alert.
 * `cover`:  Whether the alert's subject is a material whose cover against lead
 *           time decides the chip (a capacity group or a commitment has none).
 * @type {Readonly<Partial<Record<InventoryAlertRule, { lane: string; page: string; cover: boolean }>>>}
 */
export const ALERT_ROWS = {
  supplierBelowRop: { lane: 'stock', page: '/supplier/inventory', cover: true },
  coverage: { lane: 'stock', page: '/supplier/inventory', cover: true },
  capacityBelowDemand: { lane: 'stock', page: '/supplier/capacity', cover: false },
  commitmentBelowForecast: { lane: 'forecast', page: '/supplier/forecasts', cover: false }
};

/**
 * @param {{
 *   alerts: readonly InventoryAlert[];
 *   t: TFunction;
 *   coverOf: (codes: readonly string[]) => StockCover[];
 *   groupLabel: (id: string) => string;
 * }} input
 * @returns {UnratedTask[]}
 */
export function supplierAlertTasks({ alerts, t, coverOf, groupLabel }) {
  const open = alerts.filter((a) => a.status === 'open');
  return /** @type {InventoryAlertRule[]} */ (Object.keys(ALERT_ROWS)).flatMap((rule) => {
    const row = ALERT_ROWS[rule];
    const mine = open.filter((a) => a.rule === rule);
    if (!row || mine.length === 0) return [];
    return [
      {
        id: `alert-${rule}`,
        lane: row.lane,
        label: t(`inv.alerts.sup.rule.${rule}`),
        count: mine.length,
        deadlines: [],
        reviewWhenGrey: true,
        stock: row.cover ? coverOf(mine.map((a) => a.subject)) : [],
        subjectsLine: mine
          .map((a) => (rule === 'capacityBelowDemand' ? groupLabel(a.subject) : a.subject))
          .join(', '),
        to: oneRecordOrFiltered(
          mine,
          (a) => alertHref(a, 'supplier'),
          () => deepLink(row.page, {})
        )
      }
    ];
  });
}
