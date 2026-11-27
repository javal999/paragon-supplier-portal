/** @import React from 'react' */
/** @import { TFunction } from 'i18next' */
/** @import { GroupTab, RangeFilter } from '../const' */
import SubTabs from '@components/ui-v2/SubTabs';
import FilterChipsBar from '@components/ui-v2/FilterChipsBar';
import SearchBar from '@components/ui-v2/SearchBar';

/**
 * @typedef {object} OrdersFiltersProps
 * @property {Record<GroupTab, number>} counts  PO count per tab.
 * @property {GroupTab} group  The selected tab.
 * @property {(group: GroupTab) => void} setGroup
 * @property {RangeFilter} range  The selected order-date range.
 * @property {(range: RangeFilter) => void} setRange
 * @property {string} search  The search text.
 * @property {(search: string) => void} setSearch
 * @property {string} supplier  The selected supplier name, '' for all.
 * @property {(supplier: string) => void} setSupplier
 * @property {readonly string[]} supplierNames  The suppliers the rows name.
 * @property {TFunction} t
 */

/**
 * The worklist's filters, in render order: the status tabs, the order-date
 * range chips and the search bar. Moved out of `BuyerOrders.jsx` by the Phase 5
 * page split (no behaviour change).
 * @type {React.FC<OrdersFiltersProps>}
 */
const OrdersFilters = ({
  counts,
  group,
  setGroup,
  range,
  setRange,
  search,
  setSearch,
  supplier,
  setSupplier,
  supplierNames,
  t
}) => (
  <>
    <SubTabs
      options={[
        { id: 'all', label: t('buyerOrders.tab.all'), count: counts.all },
        { id: 'escalated', label: t('oc.tab.escalated'), count: counts.escalated },
        { id: 'review', label: t('oc.tab.review'), count: counts.review },
        { id: 'rejected', label: t('oc.tab.rejected'), count: counts.rejected },
        { id: 'pending', label: t('buyerOrders.tab.pending'), count: counts.pending },
        { id: 'confirmed', label: t('buyerOrders.tab.confirmed'), count: counts.confirmed },
        { id: 'transit', label: t('buyerOrders.tab.transit'), count: counts.transit },
        { id: 'delivered', label: t('buyerOrders.tab.delivered'), count: counts.delivered },
        { id: 'closed', label: t('buyerOrders.tab.closed'), count: counts.closed }
      ]}
      value={group}
      onChange={setGroup}
      className="mb-5"
    />

    <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
      <FilterChipsBar
        options={[
          { id: '7d', label: t('buyerOrders.range.7d') },
          { id: '30d', label: t('buyerOrders.range.30d') },
          { id: '90d', label: t('buyerOrders.range.90d') },
          { id: 'all', label: t('buyerOrders.range.all') }
        ]}
        value={range}
        onChange={setRange}
      />
      {/* DRF-12 (BL-395) — the supplier filter, kept in the page address. */}
      <label className="inline-flex items-center gap-2 text-xs text-text-secondary">
        <span>{t('buyerOrders.filter.supplier')}</span>
        <select
          data-testid="buyer-orders-supplier-filter"
          value={supplier}
          onChange={(e) => setSupplier(e.target.value)}
          className="h-8 rounded-md border border-border-input bg-white px-2 text-sm text-text-primary max-w-[240px]"
        >
          <option value="">{t('buyerOrders.filter.allSuppliers')}</option>
          {supplierNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
    </div>

    <div className="mb-4">
      <SearchBar
        value={search}
        onChange={setSearch}
        placeholder={t('buyerOrders.search.placeholder')}
      />
    </div>
  </>
);

export default OrdersFilters;
