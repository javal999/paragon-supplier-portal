// Safety stock, safety lead time and reorder point i18n fragment (REQ-E14-04).
// Namespace: sst.*
//
// Business language only. Mono data (quantities, days, dates, codes, rates)
// is rendered through <Data> and never keyed.

/** @type {Record<string, string>} */
export const safetyStockEn = {
  // F-25 — the title matches the menu label.
  'sst.title': 'Safety stock targets',
  'sst.subtitle':
    'Safety stock sized from the plan’s own forecast errors against a fill-rate target, a safety lead time from each supplier’s late deliveries, and the reorder point — compared with SAP’s safety stock.',
  'sst.meta.method': 'Fill-rate target on the errors as they happened',
  'sst.synthetic':
    'Calculated on synthetic data built to reproduce PTI’s current measures. It proves the calculations, not the business answer.',
  'sst.tierDefault':
    'Tiers are assigned by volume until the Material Planner lists them: the top 20% of materials by volume get the high target, slow movers the slow target, the rest the standard target. Marked “default”.',
  'sst.targets':
    'Targets in force: high-volume {{high}}, other {{standard}}, slow movers {{slow}}. The administrator sets them.',

  'sst.kpi.freed.sub': '{{sap}} pallets at SAP’s safety stock, {{engine}} at the engine’s',
  'sst.kpi.tiers.sub': 'High {{high}} · standard {{standard}} · slow {{slow}}',
  'sst.kpi.fallback.sub': 'Fewer than {{min}} past plans to learn from',
  'sst.kpi.groupDefault.sub': 'Supplier with fewer than {{min}} deliveries in the material group',
  'sst.pallets': '{{value}} pallets',

  'sst.col.material': 'Material',
  'sst.col.history': 'History',
  'sst.col.change': 'Since last run',
  'sst.change.none': 'No change',
  'sst.change.from': 'from {{value}}',
  'sst.change.rop': 'Reorder point',
  'sst.change.lastRun_one': '{{count}} material’s safety stock changed since the last run —',
  'sst.change.lastRun_other': '{{count}} materials’ safety stock changed since the last run —',
  'sst.change.lastRunPackaging': 'packaging (weekly) as of',
  'sst.change.lastRunRaw': 'raw material (monthly) as of',
  'sst.change.recomputed':
    'The last run is recalculated on today’s records at its own date, so a delivery recorded since then is included and the administrator’s current targets are used.',
  'sst.cause.historyReached': 'Enough history now: the engine’s value replaces SAP’s',
  'sst.cause.historyLost': 'Too little history now: SAP’s value is used',
  'sst.cause.tier': 'Tier changed: {{from}} → {{to}}',
  'sst.cause.target': 'Target changed: {{from}} → {{to}}',
  'sst.cause.errors': 'Forecast errors updated: {{added}} past plans added, {{dropped}} dropped',
  'sst.cause.orderLot': 'Expected order per cycle changed: {{from}} → {{to}}',
  'sst.cause.window': 'Lead time window changed: {{from}} → {{to}} weeks',
  'sst.cause.sapValue': 'SAP’s safety stock changed',
  'sst.cause.plan': 'New plan: expected demand over the window changed (reorder point)',
  'sst.cause.new': 'Not in the last run',

  'sst.tier.high': 'High volume',
  'sst.tier.standard': 'Standard',
  'sst.tier.slow': 'Slow mover',
  'sst.tier.default': 'default',
  'sst.source.engine': 'From forecast errors',
  'sst.source.sap': 'SAP value — too little history',
  'sst.slt.days': '{{count}} days',
  'sst.slt.supplier': 'from {{count}} deliveries',
  'sst.slt.groupDefault': 'group default',
  'sst.slt.none': 'no source',
  'sst.history.origins': '{{count}} past plans',
  'sst.history.none': 'No usable past plan',
  'sst.history.fillRate': 'fill rate on history {{value}}',
  'sst.bias': 'Errors all one way: forecast bias',
  'sst.reliesOnLot': 'No safety stock: relies on the order lot (MOQ) — review',

  'sst.detail.title': 'The history behind it',
  'sst.detail.select': 'Select a material to see the errors behind its safety stock.',
  'sst.detail.window':
    'Each error is what was needed minus what the plan said, summed over {{weeks}} weeks (lead time plus the review week).',
  'sst.detail.q': 'Expected order per cycle',
  'sst.detail.fillRate': 'Fill-rate safety stock',
  'sst.detail.quantile': 'Error level exceeded only {{share}} of the time',
  'sst.detail.rop': 'Expected demand over the window',
  'sst.err.origin': 'Plan made',
  'sst.err.planned': 'Planned',
  'sst.err.actual': 'Needed',

  // PSC-4 (BL-339) — model A: the three buffers, the cover setting and the
  // Material Buffer's event window.
  'sst.buffers.title': 'Buffers (model A)',
  'sst.buffers.intro':
    'One baseline, LTP A. Protection Buffer = max(0, AVG(LTP B) − AVG(LTP A)) × the Protection cover setting over the lead-time weeks. Strategic Buffer = the festive component (the sum of max(0, LTP Festive − LTP A)) plus the Material Buffer (its own coverage weeks × the average weekly LTP A over them) while the event calendar switches it on. ROP Order adds each component once; a buffer whose input is missing is not added.',
  'sst.buffers.notAvailable': 'Not available',
  'sst.buffers.cover.label': 'Protection cover setting P (weeks)',
  'sst.buffers.coverage.label': 'Material Buffer coverage (weeks)',
  'sst.buffers.weeks.save': 'Save the setting',
  'sst.buffers.cover.hint':
    'Default 4 weeks: it multiplies the average LTP B minus LTP A over the lead-time weeks.',
  'sst.buffers.coverage.hint':
    'Default 2 weeks: the next N hub weeks of LTP A averaged, times N. Each setting moves ROP Order only.',
  'sst.buffers.switch.title': 'Material Buffer switch',
  'sst.buffers.switch.on': 'On',
  'sst.buffers.switch.off': 'Off',
  'sst.buffers.switch.fromCalendar': 'from the event calendar',
  'sst.buffers.switch.fromOverride': 'from the planner override',
  'sst.buffers.switch.override': 'Override',
  'sst.buffers.switch.followCalendar': 'Follow the event calendar',
  'sst.buffers.switch.forceOn': 'Force on',
  'sst.buffers.switch.forceOff': 'Force off',
  'sst.buffers.switch.reason': 'Reason',
  'sst.buffers.switch.reasonHint':
    'At least {{min}} characters. The override stays until it is cleared.',
  'sst.buffers.switch.save': 'Save the override',
  'sst.buffers.window.CNY': 'CNY window: {{from}} to {{to}}',
  'sst.buffers.window.Typhoon': 'Typhoon window: {{from}} to {{to}}',
  'sst.buffers.window.none': 'No event window covers this week: the Material Buffer is off.',
  'sst.buffers.col.supplier': 'Supplier',
  'sst.buffers.col.protection': 'Protection',
  'sst.buffers.col.festive': 'Strategic, festive',
  'sst.buffers.col.material': 'Strategic, material',
  'sst.buffers.col.strategic': 'Strategic total',
  'sst.buffers.col.ropOrder': 'ROP Order',
  'sst.buffers.leadTime': 'Lead time {{weeks}} weeks',
  'sst.buffers.protectionBasis': 'AVG B {{b}} − AVG A {{a}}, × {{p}}',
  'sst.buffers.materialBasis': '{{p}} weeks × {{avg}} a week',
  'sst.buffers.materialOff': 'Switch off this week: not added',
  'sst.buffers.missing': 'Not available, not added: {{parts}}',
  'sst.buffers.ropParts': 'Cycle {{cycle}} + protection {{protection}} + strategic {{strategic}}',
  'sst.buffers.definitions':
    "The cover setting, the event window and the Material Buffer switch move ROP Order only: they are recorded with the figure's stored inputs and rules version (DRC-D16) and write no DA version.",
  'sst.buffers.refused': 'The change was refused',
  'sst.buffers.saved.coverWeeks': 'Protection cover setting saved',
  'sst.buffers.saved.coverageWeeks': 'Material coverage saved',
  'sst.buffers.saved.materialBufferOn': 'Material Buffer switch saved',

  // BL-482c (CLO-8 BR-04) — the event stock split. The event names and the
  // "Includes X for Y" text are shared with the supplier stock page.
  'eventStock.kind.CNY': 'Chinese New Year',
  'eventStock.kind.Typhoon': 'Typhoon',
  'eventStock.kind.Ramadan': 'Ramadan to Lebaran',
  'eventStock.includes': 'Includes {{quantity}} for {{event}}',
  'sst.eventStock.title': 'Event stock split',
  'sst.eventStock.intro':
    'Who keeps the stock for a season or an event: PTI, the supplier or both. The split is the share of the strategic buffer above, per supplier, material and kind of event; PTI’s part is rounded up to a whole unit and the supplier keeps the rest. While the event runs, PTI’s part is added to ROP Fisik; max stock does not change. ROP Order already holds the full strategic buffer.',
  'sst.eventStock.notDecided': 'Not decided yet',
  'sst.eventStock.ptiPct': 'PTI keeps {{pct}}%',
  'sst.eventStock.running': 'Runs this week: {{from}} to {{to}}',
  'sst.eventStock.parts':
    'Strategic buffer {{total}} {{uom}}: PTI {{pti}} {{uom}}, supplier {{supplier}} {{uom}}',
  'sst.eventStock.noPart':
    'No strategic buffer part is available this week, so no quantity is split.',
  'sst.eventStock.aboveMax':
    'ROP Fisik with PTI’s part, {{rop}} {{uom}}, is above PTI’s max stock, {{max}} {{uom}}. The split can still be saved.',
  'sst.eventStock.label.kind': 'Event',
  'sst.eventStock.label.pct': 'PTI share (%)',
  'sst.eventStock.label.reason': 'Reason',
  'sst.eventStock.save': 'Save the split',
  'sst.eventStock.saved': 'Event stock split for {{supplier}} · {{material}} saved',
  'sst.eventStock.refused': 'Not saved: {{reason}}',
  'sst.eventStock.invalid': 'Enter a percentage from 0 to 100 and a reason.',
  'sst.eventStock.history.title': 'Split history',
  'sst.eventStock.history.empty': 'No split recorded yet.',
  'sst.eventStock.history.by': 'By {{by}}',
  'sst.def.title': 'How it is calculated',
  'sst.def.errors':
    'At every past week a plan was made, the plan is turned into material quantities through the bill of materials and compared with what was actually needed over the lead time plus one review week.',
  'sst.def.fillRate':
    'Safety stock is the smallest stock at which the units expected short per order cycle are no more than (1 − the fill-rate target) of the expected order. A large minimum order already fills most demand, so it needs less safety stock.',
  'sst.def.fallback':
    'With fewer than 30 past plans to learn from, SAP’s safety stock is used, and marked.',
  'sst.def.slt':
    'Safety lead time: of the supplier’s deliveries in the last 26 weeks, the delay after the confirmed date that the set share arrived within. Fewer than 5 deliveries: the material group’s value, marked.',
  'sst.def.rop':
    'Reorder point: expected demand over the lead time plus the review week, plus the safety stock.',
  'sst.def.change':
    'Since last run: each run is compared with the last run of its stream — packaging a week before, raw material four weeks before — and the cause is read from what changed in the inputs: the tier or target, the forecast errors, the expected order per cycle, the lead time window, or, for the reorder point, the plan.',

  // BL-193 (DRC-7) / BL-197 (DRC-11) — the OSIP default rule beside the
  // engine's fill-rate challenger. "ROP Order", "ROP Fisik", "MPQ", "MOQ",
  // "LTP", "koli", "CV" and "FG" are the planners' own terms, kept in both languages.
  'sst.osip.provisional': 'Provisional: rule awaiting Material Planning ({{questions}})',
  // U-15 (BL-257) — the master-data defaults in a Provisional label, as words.
  'sst.osip.default.MPQ': 'MPQ = order multiple until master data',
  'sst.osip.default.MDQ': 'MDQ = MOQ until master data',
  'sst.osip.challenger': 'Challenger: engine fill rate',
  'sst.osip.noCapacity': 'Production capacity not available: left out of the min',
  'sst.osip.unavailable.NO_LTP': 'No LTP over the lead time',
  'sst.osip.unavailable.NO_CONSUMPTION': 'No consumption recorded',
  'sst.osip.unavailable.NO_SUPPLY_AREA': 'No supply area for f',
  'sst.osip.flag.LTP_NOT_AVAILABLE': 'No LTP: left out of the min',
  'sst.osip.flag.NO_ROUNDING_SIZE': 'No rounding size: rounded to a unit',
  'sst.osip.soTitle': 'SD {{sd}} · lead time {{weeks}} weeks · rounded up to {{roundTo}}',
  'sst.osip.fisikTitle': 'Demand {{demand}} a day · f {{f}} days',
  'sst.osip.cv.stable': 'Stable',
  'sst.osip.cv.fluctuative': 'Fluctuative',
  'sst.osip.cv.noBom': 'No BOM line',
  'sst.osip.cv.noDemand':
    'No FG demand in the window, or fewer full months of history than the window',
  'sst.osip.cv.title_one':
    '{{count}} finished good over {{window}}; each finished good is its own variant',
  'sst.osip.cv.title_other':
    '{{count}} finished goods over {{window}}, weighted by demand; each finished good is its own variant',
  'sst.osip.cv.windowMonths_one': '{{count}} full month',
  'sst.osip.cv.windowMonths_other': '{{count}} full months',
  'sst.osip.cv.windowWeeks_one': '{{count}} week',
  'sst.osip.cv.windowWeeks_other': '{{count}} weeks',
  'sst.osip.rules.title': 'OSIP rule switches',
  'sst.osip.rules.note':
    'Read only: the OSIP figures are recalculated under the rules chosen here. Nothing is saved, and the plan keeps the defaults.',
  'sst.osip.rules.changed': 'Not the default rules: the OSIP figures below are a what-if.',
  'sst.osip.rules.sdSource': 'SD behind the safety order (B2)',
  'sst.osip.rules.sdSource.ltp13w': 'LTP, next 13 weeks (default)',
  'sst.osip.rules.sdSource.ltp': 'LTP over the lead time (earlier default; PPT 7)',
  'sst.osip.rules.sdSource.consumption12w': 'Consumption, last 12 weeks (sheet)',
  'sst.osip.rules.safetyRounding': 'Safety order rounds up to (B4)',
  'sst.osip.rules.safetyRounding.mpq': 'MPQ (default)',
  'sst.osip.rules.safetyRounding.koli': 'Koli (units per pallet)',
  'sst.osip.rules.safetyRounding.moq': 'MOQ',
  'sst.osip.rules.fisikSafety': 'ROP Fisik safety formula (B1)',
  'sst.osip.rules.fisikSafety.deck': 'Deck: g × lowest demand, up to the MPQ (default)',
  'sst.osip.rules.fisikSafety.sheet': 'Sheet: Z × √f × SD + g × average demand',
  'sst.osip.rules.fisikDemandIncludesLtp': 'ROP Fisik demand (B5)',
  'sst.osip.rules.fisikDemandIncludesLtp.on': 'Lowest includes LTP (default)',
  'sst.osip.rules.fisikDemandIncludesLtp.off': 'Lowest without LTP (sheet)',
  'sst.osip.def.safetyOrder':
    'Safety order (ROP Order) = {{z}} × √(lead time in weeks) × the standard deviation of the supplier’s LTP over the next {{weeks}} weeks, rounded up to a multiple of the MPQ. Until the master data carries an MPQ, the order multiple is used.',
  'sst.osip.def.fisik':
    'ROP Fisik safety = 1 day × the lowest of the highest daily consumption of the last 3 months and the daily LTP, rounded up to the MPQ. Consumption is the material’s recorded consumption times the supplier’s share. Production capacity also belongs in the lowest; the hub has no figure for it, so it is left out.',
  'sst.osip.def.cv':
    'CV = standard deviation ÷ average of each finished good’s monthly demand over the last {{months}} full calendar months. A component takes its finished goods’ CVs weighted by their average demand. Stable below {{threshold}}, fluctuative from {{threshold}}. Finished goods carry no variant grouping yet, so each one is its own variant.',
  // BL-342 (PSC-5 BR-03) — the CV explanation, folded like BL-208's level guide.
  'sst.cv.guide.summary': 'How the CV is calculated',
  'sst.cv.guide.current':
    '{{material}}: CV {{cv}} ({{category}}) over the last {{months}} full calendar months, from {{count}} finished goods with demand.',
  'sst.cv.guide.noCv':
    'This material has no CV: no BOM line names it, or no finished good behind it has demand over the last {{months}} full calendar months.',
  'sst.cv.guide.window.title': 'The window',
  'sst.cv.guide.window':
    'The last {{months}} full calendar months of finished-goods demand, built from the weekly sell-in history before today. Stock-outs are filled as the engine fills them, each week is spread over its 7 days, and only whole months are counted.',
  'sst.cv.guide.formula.title': 'The calculation (DRC-11)',
  'sst.cv.guide.formula':
    'CV = the standard deviation of a finished good’s monthly demand ÷ its average monthly demand over the window. A high figure means the demand swings widely around its average; a low figure means it is steady.',
  'sst.cv.guide.component.title': 'A component',
  'sst.cv.guide.component':
    'A component has no demand of its own: it takes the CV of the finished goods its BOM feeds, weighted by each one’s average demand. A component whose BOM names no finished good has no CV.',
  'sst.cv.guide.threshold.title': 'Stable or fluctuative',
  'sst.cv.guide.threshold':
    'Stable below {{threshold}}, fluctuative at {{threshold}} or above. The category is read, not set: the suggested OSIP level uses it (see “How the level is suggested”), and the DRC-11 calculation behind it is unchanged.',
  'sst.cv.guide.variants.title': 'Variants',
  'sst.cv.guide.variants':
    'The data carries no variant grouping, so each finished good is its own variant and is weighted separately.',
  'sst.osip.def.challenger':
    'The OSIP figures are the default rule. The engine’s fill-rate safety stock stays beside them as the challenger.',
  // PSC-5 BR-02 (BL-341) — the ROP-level view.
  'sst.ropLevel.title': 'ROP-level view',
  'sst.ropLevel.intro':
    'Materials grouped by their OSIP level, with PTI stock against the PTI reorder point and the Max Stock. A warning shows when PTI stock is below the reorder point or at or above Max.',
  'sst.ropLevel.col.warning': 'Warning',
  'sst.ropLevel.belowRop': 'Below ROP',
  'sst.ropLevel.atMax': 'At or above Max',
  'sst.ropLevel.noFigures': 'No PTI stock record',
  // BL-196 (DRC-10, DRC-D11) / BL-198 (DRC-12a)
  'sst.rop.challenger': 'Challenger: engine reorder point',
  'sst.rop.level': 'Level {{level}}',
  'sst.rop.levelSource.default': 'Default level (C2)',
  'sst.rop.levelSource.planner': 'Set by the planner',
  'sst.rop.levelSource.classification': 'Suggested level, confirmed by the planner',
  'sst.rop.npd': 'NPD',
  'sst.rop.npdSampleNote':
    'NPD: the sample PO and goods-receipt history is partial, so most sample materials read as NPD until real PO history arrives.',
  'sst.rop.npdBasis.FIRST_ORDER_OPEN': 'First order not yet fully received',
  'sst.rop.npdBasis.NO_ORDER': 'No order on record',
  'sst.rop.npdBasis.FIRST_ORDER_FULFILLED': 'First order fully received',
  'sst.rop.npdBasis.WITHIN_LAUNCH_YEAR': 'Within a year of launch',
  'sst.rop.npdBasis.LAUNCH_YEAR_PASSED': 'More than a year since launch',
  'sst.rop.npdBasis.SHORT_HISTORY': 'Under 52 weeks of sales history',
  'sst.rop.npdBasis.NO_HISTORY': 'No sales history',
  'sst.rop.npdBasis.FULL_HISTORY': '52 weeks of sales history or more',
  'sst.rop.npdBasis.NO_BOM': 'No BOM line: no launch or history to read',
  'sst.rop.unavailable.NO_SAFETY_ORDER': 'Not available: no safety order',
  'sst.rop.unavailable.NO_FISIK_SAFETY': 'Not available: no ROP Fisik safety',
  'sst.rop.unavailable.NO_SUPPLY_AREA': 'Not available: no supply area for f',
  'sst.rop.unavailable.NO_LTP': 'Not available: no LTP',
  'sst.rop.unavailable.NO_DEMAND': 'Not available: no ROP Fisik demand',
  'sst.rop.unavailable.NO_LEAD_TIME_STEPS': 'Not available: no lead time by step',
  'sst.rop.unavailable.NO_BOTTLENECK_LEAD_TIME':
    'Not available: no bottleneck production lead time set',
  'sst.rop.unavailable.NOT_ON_ROUTE': 'Not available: no {{steps}} lead time on this route',
  'sst.rop.step.orderToPrincipal': 'order-to-principal',
  'sst.rop.step.orderingMaterial': 'ordering-material',
  'sst.rop.step.machineQueue': 'machine-queue',
  'sst.rop.step.production': 'production',
  'sst.rop.step.shipment': 'shipment',
  'sst.rop.step.delivery': 'delivery',
  'sst.rop.flag.LEVEL_FALLBACK': 'No formula for this level: level 4 used',
  'sst.rop.flag.NO_MDQ': 'No MDQ: rounded to a unit',
  'sst.rop.flag.NO_PALLET_SIZE': 'No pallet size: rounded to a unit',
  'sst.rop.flag.NO_MAX_ROUNDING': 'No koli or MOQ: rounded to a unit',
  'sst.rop.ropOrderTitle': 'Cycle stock {{cycle}} + safety order',
  'sst.rop.ropFisikTitle': 'Level {{level}} · cycle {{cycle}} + safety',
  'sst.rop.legTitle': '{{days}} days of the lead time',
  'sst.rop.rules.title': 'ROP rule switches',
  'sst.rop.rules.note':
    'Read only: a switch recomputes the ROP figures on this page for comparison. Nothing is stored.',
  'sst.rop.rules.maxRule': 'Max (B8)',
  'sst.rop.rules.maxRule.ropPlusMinDelivery':
    'ROP Fisik + 1 minimum delivery, rounded up (default)',
  'sst.rop.rules.maxRule.deck': 'Deck: ROP rounded up to koli (local) or MOQ (import)',
  'sst.rop.rules.maxRule.sheetGuidance': 'Sheet guidance: ROP + cycle stock',
  'sst.ptiMax.title': 'PTI max stock',
  'sst.ptiMax.intro':
    'One value per material, kept by the Material Planner. Until a value is in force, the calculated value (ROP Fisik + 1 minimum delivery) is used.',
  'sst.ptiMax.calculated': 'Calculated, not yet set',
  'sst.ptiMax.unavailable': 'Not available: the ROP Fisik inputs are missing',
  'sst.ptiMax.inForce': 'In force from {{date}}: {{reason}}',
  'sst.ptiMax.warning':
    'Below ROP Fisik + 1 minimum delivery ({{floor}} {{uom}}). The value is still saved and counts.',
  'sst.ptiMax.label.quantity': 'Max stock ({{uom}})',
  'sst.ptiMax.label.startDate': 'Start date',
  'sst.ptiMax.label.reason': 'Reason',
  'sst.ptiMax.save': 'Save max stock',
  'sst.ptiMax.saved': 'PTI max stock for {{material}} set to {{qty}} {{uom}}',
  'sst.ptiMax.refused': 'Not saved: {{reason}}',
  'sst.ptiMax.invalid': 'Enter a whole number of 0 or more, a start date and a reason.',
  'sst.ptiMax.history.title': 'Max stock history',
  'sst.ptiMax.history.empty': 'No value entered yet.',
  'sst.ptiMax.history.before': 'Before:',
  'sst.ptiMax.history.after': 'After:',
  'sst.ptiMax.history.calculatedBefore': 'Calculated',
  'sst.ptiMax.history.start': 'Start:',
  'sst.ptiMax.history.by': 'By {{by}}',
  'sst.ptiMax.history.unattributed': 'Not attributed (no named person in session)',
  'sst.rop.rules.npdRule': 'NPD until (D1)',
  'sst.rop.rules.npdRule.firstOrderFulfilled': 'First order fully received (default)',
  'sst.rop.rules.npdRule.oneYearAfterLaunch': 'One year after launch (sheet)',
  'sst.rop.rules.npdRule.52WeeksHistory': '52 weeks of sales history (engine)',
  'sst.rop.detail.title': 'OSIP level and reorder points',
  'sst.rop.detail.level': 'OSIP level {{level}}',
  'sst.rop.detail.supplier': 'Supplier',
  'sst.rop.detail.npdYes': 'NPD: ROP Fisik demand is the highest LTP of the next 3 months',
  'sst.rop.detail.npdNo': 'Not NPD',
  'sst.rop.detail.firstOrder': 'First order {{po}}: {{received}} of {{ordered}} {{uom}} received',
  'sst.rop.detail.npdEffect':
    'When the tag drops, the planner gets the Home task “Review ROP after first order” to review the ROP on CO and IR, the real demand. Setting or confirming the level closes it.',
  'sst.rop.detail.supplierReading':
    'ROP Supplier is the supplier’s physical maximum stock: the ROP Fisik demand times its bottleneck production lead time, queueing included, rounded up to the MPQ (Material Planning, 28 Oct 2026). Feedstock has no ROP: the supplier covers it from the demand anticipation and the POs. ROP to principal is read until Material Planning defines it: the ROP Fisik demand over the order-to-principal part of the lead time.',
  'sst.values.title': 'OSIP values for this material and its suppliers',
  'sst.values.note':
    'Set by the Material Planner (Material Planning answers, 28 Oct 2026). An empty field uses the default shown in grey. Every OSIP figure on this page follows a saved value.',
  'sst.values.z': 'Z (service level)',
  'sst.values.g': 'g (fixed safety days)',
  'sst.values.owners':
    'Z should come from SAP’s service-level master data by material criticality once it is connected. g is owned by Logistics Operations for ROP Fisik and Supply Sustainability for ROP Order; the hub applies it in ROP Fisik.',
  'sst.values.col.supplier': 'Supplier',
  'sst.values.fDays': 'Days',
  'sst.values.days': 'Days, queueing included',
  'sst.values.notSet': 'Not set',
  'sst.values.pullDaily': 'Yes: confirms stock and feedstock daily',
  'sst.values.pullWeekly': 'No: confirms weekly, with the demand anticipation',
  'sst.values.save': 'Save',
  'sst.values.reset': 'Use default',
  'sst.values.refused': 'Value not saved',
  'sst.values.saved.z': 'Z saved',
  'sst.values.saved.g': 'g saved',
  'sst.values.saved.f': 'Replenishment cycle saved',
  'sst.values.saved.pullAgreement': 'Pull agreement saved',
  'sst.values.saved.bottleneckLeadTimeDays': 'Bottleneck lead time saved',
  'sst.rop.levelForm.label': 'OSIP level',
  'sst.rop.levelForm.save': 'Save level',
  'sst.rop.levelForm.confirm': 'Confirm level',
  'sst.rop.levelForm.saved': 'Level saved',
  'sst.rop.levelForm.savedDesc': 'Level {{level}} is in force for {{material}}.',
  'sst.rop.levelForm.refused': 'The level was not saved',
  // BL-208 (DRC-19) [Proposed] — the suggested level
  'sst.rop.suggest.level': 'Suggested: level {{level}} ({{method}}), because {{reason}}.',
  'sst.rop.suggest.noLevel': 'Suggested: {{method}}, because {{reason}}.',
  'sst.rop.suggest.none': 'No level suggested.',
  'sst.rop.suggest.method.manualOrder': 'Manual Order',
  'sst.rop.suggest.method.projectOrder': 'Project Order',
  'sst.rop.suggest.method.continuousReview': 'Continuous Review',
  'sst.rop.suggest.method.periodicReview': 'Periodic Review',
  'sst.rop.suggest.method.fixedOrder': 'Fixed Order',
  'sst.rop.suggest.method.exceptionBased': 'Exception Based, strategic buffer, no OSIP level',
  'sst.rop.suggest.reason.tag': 'the material is tagged {{tag}}',
  'sst.rop.suggest.reason.cvFluctuative': 'CV {{cv}} is {{threshold}} or above (fluctuative)',
  'sst.rop.suggest.reason.cvStable': 'CV {{cv}} is below {{threshold}} (stable)',
  'sst.rop.suggest.tag.pipo': 'PIPO',
  'sst.rop.suggest.tag.oneShot': 'one shot',
  'sst.rop.suggest.tag.festive': 'festive / uplift / CNY',
  'sst.rop.suggest.tag.commodity': 'commodity',
  'sst.rop.suggest.gap.NO_TAG': 'No order-method tag in the hub: decided by demand pattern.',
  'sst.rop.suggest.gap.NO_CV': 'No CV: no parent SKU with demand.',
  'sst.rop.suggest.gap.NO_SOURCE': 'No purchasing source: no MPQ, so JIT (level 6) is not checked.',
  'sst.rop.suggest.gap.NO_CONSUMPTION':
    'No recorded consumption: no MPQ rate, so JIT (level 6) is not checked.',
  'sst.rop.suggest.gap.NO_PALLET_MIX':
    'MPQ rate {{rate}} days is {{max}} or less (continuous): JIT (level 6) needs pallet-mix data.',
  'sst.rop.suggest.proposed': 'Proposed: awaiting owner review ({{refs}})',
  'sst.rop.suggest.use': 'Use suggestion',
  'sst.rop.suggest.matches': 'The level in force matches the suggestion.',
  // The rules behind the suggested level, shown on demand under the suggestion.
  'sst.rop.guide.summary': 'How the level is suggested',
  'sst.rop.guide.intro':
    'The hub checks these rules from top to bottom and stops at the first one that applies. It only suggests a level; the Material Planner sets it.',
  'sst.rop.guide.col.step': 'Step',
  'sst.rop.guide.col.when': 'When',
  'sst.rop.guide.col.suggests': 'Suggests',
  'sst.rop.guide.col.today': 'In the hub today',
  'sst.rop.guide.when.tag': 'The material is tagged {{tag}}',
  'sst.rop.guide.when.cvFluctuative':
    'No tag, and demand CV is {{threshold}} or above (fluctuative)',
  'sst.rop.guide.when.cvStable': 'No tag, and demand CV is below {{threshold}} (stable)',
  'sst.rop.guide.when.jit':
    'Periodic Review, MPQ ÷ daily consumption is {{max}} days or less (continuous production), and 1 pallet mix HU = Yes',
  'sst.rop.guide.suggests.level': 'Level {{level}}, {{method}}',
  'sst.rop.guide.suggests.noLevel': '{{method}}',
  'sst.rop.guide.suggests.jit': 'Level 6, JIT',
  'sst.rop.guide.today.noTag': 'Not used: the material master has no order-method tag yet.',
  'sst.rop.guide.today.used': 'Used.',
  'sst.rop.guide.today.noPalletMix':
    'Never suggested: the hub has no pallet-mix data. Shown as a gap instead.',
  'sst.rop.guide.noCv': 'No CV, no level is suggested.',
  'sst.rop.guide.fallbackNote':
    'Levels 1 and 2 have no ROP Fisik formula of their own: the hub calculates them with the level 4 formula and flags it. A material nobody has set is at level {{defaultLevel}}.',
  'sst.rop.def.level':
    'OSIP level: set per material by the Material Planner; a material nobody set is at level 4 (warehouse replenishment). The level picks the ROP Fisik formula.',
  'sst.rop.def.rops':
    'ROP Order = cycle stock (the LTP over the lead time) + safety order: the input to ZPE007, which the hub does not run. ROP Fisik, levels 3 and 4 = the daily demand × f rounded up to the MPQ, + safety; level 5 rounds up to the MDQ (the MOQ until the master data carries an MDQ); level 6 (JIT) = 1 day of LTP rounded up to a pallet, no safety.',
  'sst.rop.def.max':
    'Max = ROP Fisik rounded up to a koli (units per pallet) for a local supplier, or to the MOQ for an import. It caps call-offs only.',
  'sst.rop.def.supplier':
    'ROP Supplier and ROP to principal are the supplier-side reorder points. The supplier’s own reorder point on the stock template is shown for reference only; no calculation reads it.',
  'sst.rop.def.npd':
    'NPD: a material is new until its first order is fully received (goods receipts). While it is, its ROP Fisik demand is the highest LTP of the next 3 months. Transition products are not told apart: the data carries no flag for them.'
};

/** @type {Record<string, string>} */
export const safetyStockId = {
  'sst.title': 'Target stok pengaman',
  'sst.subtitle':
    'Stok pengaman yang diukur dari kesalahan prakiraan rencana sendiri terhadap target tingkat pemenuhan, safety lead time dari keterlambatan setiap pemasok, dan titik pesan ulang — dibandingkan dengan stok pengaman SAP.',
  'sst.meta.method': 'Target tingkat pemenuhan atas kesalahan yang benar-benar terjadi',
  'sst.synthetic':
    'Dihitung dengan data sintetis yang dibuat untuk meniru ukuran PTI saat ini. Ini membuktikan perhitungannya, bukan jawaban bisnisnya.',
  'sst.tierDefault':
    'Tingkat ditetapkan menurut volume sampai Material Planner menetapkannya: 20% material teratas menurut volume mendapat target tinggi, material bergerak lambat target lambat, sisanya target standar. Ditandai “bawaan”.',
  'sst.targets':
    'Target berlaku: volume tinggi {{high}}, lainnya {{standard}}, bergerak lambat {{slow}}. Administrator yang menetapkannya.',

  'sst.kpi.freed.sub': '{{sap}} palet pada stok pengaman SAP, {{engine}} pada stok pengaman mesin',
  'sst.kpi.tiers.sub': 'Tinggi {{high}} · standar {{standard}} · lambat {{slow}}',
  'sst.kpi.fallback.sub': 'Kurang dari {{min}} rencana lampau untuk dipelajari',
  'sst.kpi.groupDefault.sub': 'Pemasok dengan kurang dari {{min}} pengiriman dalam grup material',
  'sst.pallets': '{{value}} palet',

  'sst.col.material': 'Material',
  'sst.col.history': 'Riwayat',
  'sst.col.change': 'Sejak perhitungan terakhir',
  'sst.change.none': 'Tidak berubah',
  'sst.change.from': 'dari {{value}}',
  'sst.change.rop': 'Titik pesan ulang',
  'sst.change.lastRun_other':
    'Stok pengaman {{count}} material berubah sejak perhitungan terakhir —',
  'sst.change.lastRunPackaging': 'kemasan (mingguan) per',
  'sst.change.lastRunRaw': 'bahan baku (bulanan) per',
  'sst.change.recomputed':
    'Perhitungan terakhir dihitung ulang dengan catatan hari ini pada tanggalnya sendiri, sehingga pengiriman yang tercatat sejak itu ikut dihitung dan target administrator yang berlaku sekarang dipakai.',
  'sst.cause.historyReached': 'Riwayat kini cukup: nilai mesin menggantikan nilai SAP',
  'sst.cause.historyLost': 'Riwayat kini terlalu sedikit: nilai SAP dipakai',
  'sst.cause.tier': 'Tingkat berubah: {{from}} → {{to}}',
  'sst.cause.target': 'Target berubah: {{from}} → {{to}}',
  'sst.cause.errors':
    'Kesalahan prakiraan diperbarui: {{added}} rencana lampau ditambahkan, {{dropped}} dikeluarkan',
  'sst.cause.orderLot': 'Perkiraan pesanan per siklus berubah: {{from}} → {{to}}',
  'sst.cause.window': 'Jendela lead time berubah: {{from}} → {{to}} minggu',
  'sst.cause.sapValue': 'Stok pengaman SAP berubah',
  'sst.cause.plan': 'Rencana baru: perkiraan permintaan selama jendela berubah (titik pesan ulang)',
  'sst.cause.new': 'Tidak ada pada perhitungan terakhir',

  'sst.tier.high': 'Volume tinggi',
  'sst.tier.standard': 'Standar',
  'sst.tier.slow': 'Bergerak lambat',
  'sst.tier.default': 'bawaan',
  'sst.source.engine': 'Dari kesalahan prakiraan',
  'sst.source.sap': 'Nilai SAP — riwayat terlalu sedikit',
  'sst.slt.days': '{{count}} hari',
  'sst.slt.supplier': 'dari {{count}} pengiriman',
  'sst.slt.groupDefault': 'bawaan grup',
  'sst.slt.none': 'tidak ada pemasok',
  'sst.history.origins': '{{count}} rencana lampau',
  'sst.history.none': 'Tidak ada rencana lampau yang dapat dipakai',
  'sst.history.fillRate': 'tingkat pemenuhan atas riwayat {{value}}',
  'sst.bias': 'Kesalahan selalu satu arah: bias prakiraan',
  'sst.reliesOnLot': 'Tanpa stok pengaman: mengandalkan lot pesanan (MOQ) — tinjau',

  'sst.detail.title': 'Riwayat di baliknya',
  'sst.detail.select': 'Pilih material untuk melihat kesalahan di balik stok pengamannya.',
  'sst.detail.window':
    'Setiap kesalahan adalah kebutuhan dikurangi rencana, dijumlahkan selama {{weeks}} minggu (lead time ditambah minggu tinjauan).',
  'sst.detail.q': 'Perkiraan pesanan per siklus',
  'sst.detail.fillRate': 'Stok pengaman tingkat pemenuhan',
  'sst.detail.quantile': 'Tingkat kesalahan yang hanya terlampaui {{share}} dari waktu',
  'sst.detail.rop': 'Perkiraan permintaan selama jendela',
  'sst.err.origin': 'Rencana dibuat',
  'sst.err.planned': 'Rencana',
  'sst.err.actual': 'Kebutuhan',

  // PSC-4 (BL-339) — model A: tiga buffer, pengaturan cover, dan jendela
  // peristiwa Material Buffer.
  'sst.buffers.title': 'Buffer (model A)',
  'sst.buffers.intro':
    'Satu basis, LTP A. Protection Buffer = max(0, AVG(LTP B) − AVG(LTP A)) × pengaturan cover Proteksi atas minggu lead time. Strategic Buffer = komponen hari raya (jumlah max(0, LTP Festive − LTP A)) ditambah Material Buffer (minggu cakupannya sendiri × rata-rata LTP A mingguan atas minggu itu) selama kalender peristiwa menyalakannya. ROP Order menambahkan setiap komponen satu kali; buffer yang inputnya tidak ada tidak ditambahkan.',
  'sst.buffers.notAvailable': 'Tidak tersedia',
  'sst.buffers.cover.label': 'Pengaturan cover Proteksi P (minggu)',
  'sst.buffers.coverage.label': 'Cakupan Material Buffer (minggu)',
  'sst.buffers.weeks.save': 'Simpan pengaturan',
  'sst.buffers.cover.hint':
    'Bawaan 4 minggu: mengalikan rata-rata LTP B dikurangi LTP A atas minggu lead time.',
  'sst.buffers.coverage.hint':
    'Bawaan 2 minggu: N minggu hub berikutnya dari LTP A dirata-ratakan, dikali N. Setiap pengaturan hanya menggerakkan ROP Order.',
  'sst.buffers.switch.title': 'Saklar Material Buffer',
  'sst.buffers.switch.on': 'Nyala',
  'sst.buffers.switch.off': 'Mati',
  'sst.buffers.switch.fromCalendar': 'dari kalender peristiwa',
  'sst.buffers.switch.fromOverride': 'dari override perencana',
  'sst.buffers.switch.override': 'Override',
  'sst.buffers.switch.followCalendar': 'Ikuti kalender peristiwa',
  'sst.buffers.switch.forceOn': 'Paksa nyala',
  'sst.buffers.switch.forceOff': 'Paksa mati',
  'sst.buffers.switch.reason': 'Alasan',
  'sst.buffers.switch.reasonHint': 'Minimal {{min}} karakter. Override berlaku sampai dihapus.',
  'sst.buffers.switch.save': 'Simpan override',
  'sst.buffers.window.CNY': 'Jendela CNY: {{from}} sampai {{to}}',
  'sst.buffers.window.Typhoon': 'Jendela topan: {{from}} sampai {{to}}',
  'sst.buffers.window.none': 'Tidak ada jendela peristiwa minggu ini: Material Buffer mati.',
  'sst.buffers.col.supplier': 'Pemasok',
  'sst.buffers.col.protection': 'Proteksi',
  'sst.buffers.col.festive': 'Strategis, hari raya',
  'sst.buffers.col.material': 'Strategis, material',
  'sst.buffers.col.strategic': 'Total strategis',
  'sst.buffers.col.ropOrder': 'ROP Order',
  'sst.buffers.leadTime': 'Lead time {{weeks}} minggu',
  'sst.buffers.protectionBasis': 'AVG B {{b}} − AVG A {{a}}, × {{p}}',
  'sst.buffers.materialBasis': '{{p}} minggu × {{avg}} per minggu',
  'sst.buffers.materialOff': 'Saklar mati minggu ini: tidak ditambahkan',
  'sst.buffers.missing': 'Tidak tersedia, tidak ditambahkan: {{parts}}',
  'sst.buffers.ropParts': 'Siklus {{cycle}} + proteksi {{protection}} + strategis {{strategic}}',
  'sst.buffers.definitions':
    'Pengaturan cover, jendela peristiwa dan saklar Material Buffer hanya menggerakkan ROP Order: dicatat dengan input tersimpan dan versi aturan angka itu (DRC-D16) dan tidak menulis versi DA.',
  'sst.buffers.refused': 'Perubahan ditolak',
  'sst.buffers.saved.coverWeeks': 'Pengaturan cover Proteksi disimpan',
  'sst.buffers.saved.coverageWeeks': 'Cakupan material disimpan',
  'sst.buffers.saved.materialBufferOn': 'Saklar Material Buffer disimpan',

  'eventStock.kind.CNY': 'Tahun Baru Imlek',
  'eventStock.kind.Typhoon': 'Topan',
  'eventStock.kind.Ramadan': 'Ramadan hingga Lebaran',
  'eventStock.includes': 'Termasuk {{quantity}} untuk {{event}}',
  'sst.eventStock.title': 'Pembagian stok peristiwa',
  'sst.eventStock.intro':
    'Siapa yang menyimpan stok untuk satu musim atau peristiwa: PTI, pemasok, atau keduanya. Pembagian adalah bagian dari buffer strategis di atas, per pemasok, material dan jenis peristiwa; bagian PTI dibulatkan ke atas ke unit utuh dan sisanya disimpan pemasok. Selama peristiwa berjalan, bagian PTI ditambahkan ke ROP Fisik; stok maksimum tidak berubah. ROP Order sudah memuat seluruh buffer strategis.',
  'sst.eventStock.notDecided': 'Belum diputuskan',
  'sst.eventStock.ptiPct': 'PTI menyimpan {{pct}}%',
  'sst.eventStock.running': 'Berjalan minggu ini: {{from}} sampai {{to}}',
  'sst.eventStock.parts':
    'Buffer strategis {{total}} {{uom}}: PTI {{pti}} {{uom}}, pemasok {{supplier}} {{uom}}',
  'sst.eventStock.noPart':
    'Tidak ada bagian buffer strategis yang tersedia minggu ini, jadi tidak ada kuantitas yang dibagi.',
  'sst.eventStock.aboveMax':
    'ROP Fisik dengan bagian PTI, {{rop}} {{uom}}, melebihi stok maksimum PTI, {{max}} {{uom}}. Pembagian tetap dapat disimpan.',
  'sst.eventStock.label.kind': 'Peristiwa',
  'sst.eventStock.label.pct': 'Bagian PTI (%)',
  'sst.eventStock.label.reason': 'Alasan',
  'sst.eventStock.save': 'Simpan pembagian',
  'sst.eventStock.saved': 'Pembagian stok peristiwa untuk {{supplier}} · {{material}} disimpan',
  'sst.eventStock.refused': 'Tidak disimpan: {{reason}}',
  'sst.eventStock.invalid': 'Isi persentase 0 sampai 100 dan alasan.',
  'sst.eventStock.history.title': 'Riwayat pembagian',
  'sst.eventStock.history.empty': 'Belum ada pembagian.',
  'sst.eventStock.history.by': 'Oleh {{by}}',
  'sst.def.title': 'Cara menghitungnya',
  'sst.def.errors':
    'Pada setiap minggu lampau saat rencana dibuat, rencana diubah menjadi jumlah material melalui daftar bahan dan dibandingkan dengan kebutuhan sebenarnya selama lead time ditambah satu minggu tinjauan.',
  'sst.def.fillRate':
    'Stok pengaman adalah stok terkecil yang membuat perkiraan unit kurang per siklus pesanan tidak lebih dari (1 − target tingkat pemenuhan) dari perkiraan pesanan. Pesanan minimum yang besar sudah memenuhi sebagian besar permintaan, sehingga butuh stok pengaman lebih sedikit.',
  'sst.def.fallback':
    'Dengan kurang dari 30 rencana lampau untuk dipelajari, stok pengaman SAP yang dipakai, dan ditandai.',
  'sst.def.slt':
    'Safety lead time: dari pengiriman pemasok dalam 26 minggu terakhir, keterlambatan setelah tanggal terkonfirmasi yang dicapai porsi yang ditetapkan. Kurang dari 5 pengiriman: nilai grup material, ditandai.',
  'sst.def.rop':
    'Titik pesan ulang: perkiraan permintaan selama lead time ditambah minggu tinjauan, ditambah stok pengaman.',
  'sst.def.change':
    'Sejak perhitungan terakhir: setiap perhitungan dibandingkan dengan perhitungan terakhir alirannya — kemasan seminggu sebelumnya, bahan baku empat minggu sebelumnya — dan penyebabnya dibaca dari masukan yang berubah: tingkat atau target, kesalahan prakiraan, perkiraan pesanan per siklus, jendela lead time, atau, untuk titik pesan ulang, rencananya.',

  // BL-193 (DRC-7) / BL-197 (DRC-11). Istilah planner (ROP Order, ROP Fisik,
  // MPQ, MOQ, LTP, koli, CV, FG) dipertahankan.
  'sst.osip.provisional': 'Sementara: aturan menunggu Material Planning ({{questions}})',
  'sst.osip.default.MPQ': 'MPQ = kelipatan pesanan sampai data master',
  'sst.osip.default.MDQ': 'MDQ = MOQ sampai data master',
  'sst.osip.challenger': 'Pembanding: tingkat pemenuhan mesin',
  'sst.osip.noCapacity': 'Kapasitas produksi tidak tersedia: tidak ikut dalam nilai terendah',
  'sst.osip.unavailable.NO_LTP': 'Tidak ada LTP selama lead time',
  'sst.osip.unavailable.NO_CONSUMPTION': 'Tidak ada konsumsi tercatat',
  'sst.osip.unavailable.NO_SUPPLY_AREA': 'Tidak ada area pasokan untuk f',
  'sst.osip.flag.LTP_NOT_AVAILABLE': 'Tidak ada LTP: tidak ikut dalam nilai terendah',
  'sst.osip.flag.NO_ROUNDING_SIZE': 'Tidak ada ukuran pembulatan: dibulatkan ke satuan',
  'sst.osip.soTitle': 'SD {{sd}} · lead time {{weeks}} minggu · dibulatkan ke atas ke {{roundTo}}',
  'sst.osip.fisikTitle': 'Permintaan {{demand}} per hari · f {{f}} hari',
  'sst.osip.cv.stable': 'Stabil',
  'sst.osip.cv.fluctuative': 'Fluktuatif',
  'sst.osip.cv.noBom': 'Tidak ada baris BOM',
  'sst.osip.cv.noDemand':
    'Tidak ada permintaan FG dalam jendela, atau riwayat bulan penuh kurang dari jendela',
  'sst.osip.cv.title_other':
    '{{count}} barang jadi selama {{window}}, dibobot permintaan; setiap barang jadi adalah varian tersendiri',
  'sst.osip.cv.windowMonths_other': '{{count}} bulan penuh',
  'sst.osip.cv.windowWeeks_other': '{{count}} minggu',
  'sst.osip.rules.title': 'Pengalih aturan OSIP',
  'sst.osip.rules.note':
    'Hanya baca: angka OSIP dihitung ulang dengan aturan yang dipilih di sini. Tidak ada yang disimpan, dan rencana tetap memakai aturan bawaan.',
  'sst.osip.rules.changed': 'Bukan aturan bawaan: angka OSIP di bawah adalah simulasi.',
  'sst.osip.rules.sdSource': 'SD untuk safety order (B2)',
  'sst.osip.rules.sdSource.ltp13w': 'LTP, 13 minggu ke depan (bawaan)',
  'sst.osip.rules.sdSource.ltp': 'LTP selama lead time (bawaan sebelumnya; PPT 7)',
  'sst.osip.rules.sdSource.consumption12w': 'Konsumsi, 12 minggu terakhir (sheet)',
  'sst.osip.rules.safetyRounding': 'Safety order dibulatkan ke atas ke (B4)',
  'sst.osip.rules.safetyRounding.mpq': 'MPQ (bawaan)',
  'sst.osip.rules.safetyRounding.koli': 'Koli (unit per palet)',
  'sst.osip.rules.safetyRounding.moq': 'MOQ',
  'sst.osip.rules.fisikSafety': 'Rumus pengaman ROP Fisik (B1)',
  'sst.osip.rules.fisikSafety.deck': 'Deck: g × permintaan terendah, ke atas ke MPQ (bawaan)',
  'sst.osip.rules.fisikSafety.sheet': 'Sheet: Z × √f × SD + g × permintaan rata-rata',
  'sst.osip.rules.fisikDemandIncludesLtp': 'Permintaan ROP Fisik (B5)',
  'sst.osip.rules.fisikDemandIncludesLtp.on': 'Nilai terendah termasuk LTP (bawaan)',
  'sst.osip.rules.fisikDemandIncludesLtp.off': 'Nilai terendah tanpa LTP (sheet)',
  'sst.osip.def.safetyOrder':
    'Safety order (ROP Order) = {{z}} × √(lead time dalam minggu) × simpangan baku LTP pemasok selama {{weeks}} minggu ke depan, dibulatkan ke atas ke kelipatan MPQ. Sampai data master memuat MPQ, kelipatan pesanan yang dipakai.',
  'sst.osip.def.fisik':
    'Safety ROP Fisik = 1 hari × nilai terendah dari konsumsi harian tertinggi 3 bulan terakhir dan LTP harian, dibulatkan ke atas ke MPQ. Konsumsi adalah konsumsi material yang tercatat dikali porsi pemasok. Kapasitas produksi juga termasuk dalam nilai terendah; hub tidak punya angkanya, jadi tidak diikutkan.',
  'sst.osip.def.cv':
    'CV = simpangan baku ÷ rata-rata permintaan bulanan setiap barang jadi selama {{months}} bulan kalender penuh terakhir. Komponen memakai CV barang jadinya, dibobot permintaan rata-ratanya. Stabil di bawah {{threshold}}, fluktuatif mulai {{threshold}}. Barang jadi belum punya pengelompokan varian, jadi setiap barang jadi adalah varian tersendiri.',
  // BL-342 (PSC-5 BR-03) — penjelasan CV, dilipat seperti panduan level BL-208.
  'sst.cv.guide.summary': 'Cara CV dihitung',
  'sst.cv.guide.current':
    '{{material}}: CV {{cv}} ({{category}}) selama {{months}} bulan kalender penuh terakhir, dari {{count}} barang jadi yang punya permintaan.',
  'sst.cv.guide.noCv':
    'Material ini tidak punya CV: tidak ada baris BOM yang menyebutnya, atau tidak ada barang jadi di baliknya yang punya permintaan selama {{months}} bulan kalender penuh terakhir.',
  'sst.cv.guide.window.title': 'Jendela',
  'sst.cv.guide.window':
    '{{months}} bulan kalender penuh terakhir dari permintaan barang jadi, disusun dari riwayat penjualan mingguan sebelum hari ini. Kebuntuan stok diisi seperti mesin mengisinya, setiap minggu disebar ke 7 harinya, dan hanya bulan penuh yang dihitung.',
  'sst.cv.guide.formula.title': 'Perhitungan (DRC-11)',
  'sst.cv.guide.formula':
    'CV = simpangan baku permintaan bulanan satu barang jadi ÷ rata-rata permintaan bulanannya selama jendela. Angka tinggi berarti permintaan bergerak jauh di sekitar rata-ratanya; angka rendah berarti stabil.',
  'sst.cv.guide.component.title': 'Komponen',
  'sst.cv.guide.component':
    'Komponen tidak punya permintaan sendiri: ia memakai CV barang jadi yang diberi BOM-nya, dibobot rata-rata permintaan masing-masing. Komponen yang BOM-nya tidak menyebut barang jadi tidak punya CV.',
  'sst.cv.guide.threshold.title': 'Stabil atau fluktuatif',
  'sst.cv.guide.threshold':
    'Stabil di bawah {{threshold}}, fluktuatif mulai {{threshold}}. Kategori dibaca, bukan diatur: saran level OSIP memakainya (lihat “Cara level disarankan”), dan perhitungan DRC-11 di baliknya tidak berubah.',
  'sst.cv.guide.variants.title': 'Varian',
  'sst.cv.guide.variants':
    'Data tidak memuat pengelompokan varian, jadi setiap barang jadi adalah varian tersendiri dan dibobot terpisah.',
  'sst.osip.def.challenger':
    'Angka OSIP adalah aturan bawaan. Stok pengaman tingkat pemenuhan dari mesin tetap di sampingnya sebagai pembanding.',
  // PSC-5 BR-02 (BL-341) — tampilan tingkat ROP.
  'sst.ropLevel.title': 'Tampilan tingkat ROP',
  'sst.ropLevel.intro':
    'Material dikelompokkan menurut level OSIP-nya, dengan stok PTI terhadap titik pemesanan ulang PTI dan Max Stock. Peringatan muncul bila stok PTI di bawah titik pemesanan ulang atau mencapai atau melampaui Max.',
  'sst.ropLevel.col.warning': 'Peringatan',
  'sst.ropLevel.belowRop': 'Di bawah ROP',
  'sst.ropLevel.atMax': 'Mencapai atau di atas Max',
  'sst.ropLevel.noFigures': 'Tidak ada catatan stok PTI',
  // BL-196 (DRC-10, DRC-D11) / BL-198 (DRC-12a)
  'sst.rop.challenger': 'Pembanding: titik pemesanan ulang mesin',
  'sst.rop.level': 'Level {{level}}',
  'sst.rop.levelSource.default': 'Level bawaan (C2)',
  'sst.rop.levelSource.planner': 'Diatur perencana',
  'sst.rop.levelSource.classification': 'Level saran, dikonfirmasi perencana',
  'sst.rop.npd': 'NPD',
  'sst.rop.npdSampleNote':
    'NPD: riwayat PO dan penerimaan barang di data contoh belum lengkap, jadi sebagian besar material contoh terbaca NPD sampai riwayat PO nyata tersedia.',
  'sst.rop.npdBasis.FIRST_ORDER_OPEN': 'Pesanan pertama belum diterima penuh',
  'sst.rop.npdBasis.NO_ORDER': 'Belum ada pesanan tercatat',
  'sst.rop.npdBasis.FIRST_ORDER_FULFILLED': 'Pesanan pertama sudah diterima penuh',
  'sst.rop.npdBasis.WITHIN_LAUNCH_YEAR': 'Dalam setahun sejak peluncuran',
  'sst.rop.npdBasis.LAUNCH_YEAR_PASSED': 'Lebih dari setahun sejak peluncuran',
  'sst.rop.npdBasis.SHORT_HISTORY': 'Riwayat penjualan kurang dari 52 minggu',
  'sst.rop.npdBasis.NO_HISTORY': 'Tidak ada riwayat penjualan',
  'sst.rop.npdBasis.FULL_HISTORY': 'Riwayat penjualan 52 minggu atau lebih',
  'sst.rop.npdBasis.NO_BOM': 'Tidak ada baris BOM: tidak ada peluncuran atau riwayat untuk dibaca',
  'sst.rop.unavailable.NO_SAFETY_ORDER': 'Tidak tersedia: tidak ada safety order',
  'sst.rop.unavailable.NO_FISIK_SAFETY': 'Tidak tersedia: tidak ada Safety ROP Fisik',
  'sst.rop.unavailable.NO_SUPPLY_AREA': 'Tidak tersedia: tidak ada area pasokan untuk f',
  'sst.rop.unavailable.NO_LTP': 'Tidak tersedia: tidak ada LTP',
  'sst.rop.unavailable.NO_DEMAND': 'Tidak tersedia: tidak ada permintaan ROP Fisik',
  'sst.rop.unavailable.NO_LEAD_TIME_STEPS': 'Tidak tersedia: tidak ada lead time per tahap',
  'sst.rop.unavailable.NO_BOTTLENECK_LEAD_TIME':
    'Tidak tersedia: lead time produksi bottleneck belum diatur',
  'sst.rop.unavailable.NOT_ON_ROUTE': 'Tidak tersedia: tidak ada lead time {{steps}} di rute ini',
  'sst.rop.step.orderToPrincipal': 'pemesanan ke prinsipal',
  'sst.rop.step.orderingMaterial': 'pemesanan bahan',
  'sst.rop.step.machineQueue': 'antrean mesin',
  'sst.rop.step.production': 'produksi',
  'sst.rop.step.shipment': 'pengapalan',
  'sst.rop.step.delivery': 'pengiriman',
  'sst.rop.flag.LEVEL_FALLBACK': 'Tidak ada rumus untuk level ini: level 4 dipakai',
  'sst.rop.flag.NO_MDQ': 'Tidak ada MDQ: dibulatkan ke satuan',
  'sst.rop.flag.NO_PALLET_SIZE': 'Tidak ada ukuran palet: dibulatkan ke satuan',
  'sst.rop.flag.NO_MAX_ROUNDING': 'Tidak ada koli atau MOQ: dibulatkan ke satuan',
  'sst.rop.ropOrderTitle': 'Stok siklus {{cycle}} + pesanan pengaman',
  'sst.rop.ropFisikTitle': 'Level {{level}} · siklus {{cycle}} + pengaman',
  'sst.rop.legTitle': '{{days}} hari dari lead time',
  'sst.rop.rules.title': 'Pengalih aturan ROP',
  'sst.rop.rules.note':
    'Hanya baca: pengalih menghitung ulang angka ROP di halaman ini untuk perbandingan. Tidak ada yang disimpan.',
  'sst.rop.rules.maxRule': 'Max (B8)',
  'sst.rop.rules.maxRule.ropPlusMinDelivery':
    'ROP Fisik + 1 minimum delivery, dibulatkan ke atas (bawaan)',
  'sst.rop.rules.maxRule.deck': 'Deck: ROP dibulatkan ke atas ke koli (lokal) atau MOQ (impor)',
  'sst.rop.rules.maxRule.sheetGuidance': 'Panduan sheet: ROP + cycle stock',
  'sst.ptiMax.title': 'Stok maksimum PTI',
  'sst.ptiMax.intro':
    'Satu nilai per material, dikelola Perencana Material. Sampai ada nilai yang berlaku, nilai terhitung (ROP Fisik + 1 minimum delivery) dipakai.',
  'sst.ptiMax.calculated': 'Dihitung, belum ditetapkan',
  'sst.ptiMax.unavailable': 'Tidak tersedia: input ROP Fisik belum lengkap',
  'sst.ptiMax.inForce': 'Berlaku sejak {{date}}: {{reason}}',
  'sst.ptiMax.warning':
    'Di bawah ROP Fisik + 1 minimum delivery ({{floor}} {{uom}}). Nilai tetap disimpan dan dihitung.',
  'sst.ptiMax.label.quantity': 'Stok maksimum ({{uom}})',
  'sst.ptiMax.label.startDate': 'Tanggal mulai',
  'sst.ptiMax.label.reason': 'Alasan',
  'sst.ptiMax.save': 'Simpan stok maksimum',
  'sst.ptiMax.saved': 'Stok maksimum PTI untuk {{material}} ditetapkan {{qty}} {{uom}}',
  'sst.ptiMax.refused': 'Tidak disimpan: {{reason}}',
  'sst.ptiMax.invalid': 'Isi bilangan bulat 0 atau lebih, tanggal mulai, dan alasan.',
  'sst.ptiMax.history.title': 'Riwayat stok maksimum',
  'sst.ptiMax.history.empty': 'Belum ada nilai yang diisi.',
  'sst.ptiMax.history.before': 'Sebelum:',
  'sst.ptiMax.history.after': 'Sesudah:',
  'sst.ptiMax.history.calculatedBefore': 'Terhitung',
  'sst.ptiMax.history.start': 'Mulai:',
  'sst.ptiMax.history.by': 'Oleh {{by}}',
  'sst.ptiMax.history.unattributed': 'Tidak diatribusikan (tidak ada orang bernama dalam sesi)',
  'sst.rop.rules.npdRule': 'NPD sampai (D1)',
  'sst.rop.rules.npdRule.firstOrderFulfilled': 'Pesanan pertama diterima penuh (bawaan)',
  'sst.rop.rules.npdRule.oneYearAfterLaunch': 'Satu tahun setelah peluncuran (sheet)',
  'sst.rop.rules.npdRule.52WeeksHistory': 'Riwayat penjualan 52 minggu (mesin)',
  'sst.rop.detail.title': 'Level OSIP dan titik pemesanan ulang',
  'sst.rop.detail.level': 'Level OSIP {{level}}',
  'sst.rop.detail.supplier': 'Pemasok',
  'sst.rop.detail.npdYes': 'NPD: permintaan ROP Fisik adalah LTP tertinggi 3 bulan ke depan',
  'sst.rop.detail.npdNo': 'Bukan NPD',
  'sst.rop.detail.firstOrder':
    'Pesanan pertama {{po}}: {{received}} dari {{ordered}} {{uom}} diterima',
  'sst.rop.detail.npdEffect':
    'Saat tanda ini hilang, perencana mendapat tugas Beranda “Tinjau ROP setelah pesanan pertama” untuk meninjau ROP berdasarkan CO dan IR, permintaan nyata. Mengatur atau mengonfirmasi level menutupnya.',
  'sst.rop.detail.supplierReading':
    'ROP Supplier adalah stok fisik maksimum pemasok: permintaan ROP Fisik dikali lead time produksi bottleneck-nya, termasuk antrean, dibulatkan ke atas ke MPQ (Material Planning, 28 Okt 2026). Bahan baku pemasok tidak punya ROP: pemasok menutupnya dari demand anticipation dan PO. ROP order to principal masih tafsiran sampai Material Planning mendefinisikannya: permintaan ROP Fisik selama bagian pemesanan ke prinsipal dari lead time.',
  'sst.values.title': 'Nilai OSIP untuk material ini dan pemasoknya',
  'sst.values.note':
    'Diatur oleh Perencana Material (jawaban Material Planning, 28 Okt 2026). Kolom kosong memakai nilai bawaan berwarna abu-abu. Setiap angka OSIP di halaman ini mengikuti nilai yang disimpan.',
  'sst.values.z': 'Z (tingkat layanan)',
  'sst.values.g': 'g (hari pengaman tetap)',
  'sst.values.owners':
    'Z seharusnya berasal dari data induk tingkat layanan SAP menurut kekritisan material setelah terhubung. g dimiliki Logistics Operations untuk ROP Fisik dan Supply Sustainability untuk ROP Order; hub menerapkannya di ROP Fisik.',
  'sst.values.col.supplier': 'Pemasok',
  'sst.values.fDays': 'Hari',
  'sst.values.days': 'Hari, termasuk antrean',
  'sst.values.notSet': 'Belum diatur',
  'sst.values.pullDaily': 'Ya: konfirmasi stok dan feedstock setiap hari',
  'sst.values.pullWeekly': 'Tidak: konfirmasi mingguan, bersama demand anticipation',
  'sst.values.save': 'Simpan',
  'sst.values.reset': 'Pakai bawaan',
  'sst.values.refused': 'Nilai tidak tersimpan',
  'sst.values.saved.z': 'Z tersimpan',
  'sst.values.saved.g': 'g tersimpan',
  'sst.values.saved.f': 'Siklus pengisian ulang tersimpan',
  'sst.values.saved.pullAgreement': 'Perjanjian tarik tersimpan',
  'sst.values.saved.bottleneckLeadTimeDays': 'Lead time bottleneck tersimpan',
  'sst.rop.levelForm.label': 'Level OSIP',
  'sst.rop.levelForm.save': 'Simpan level',
  'sst.rop.levelForm.confirm': 'Konfirmasi level',
  'sst.rop.levelForm.saved': 'Level tersimpan',
  'sst.rop.levelForm.savedDesc': 'Level {{level}} berlaku untuk {{material}}.',
  'sst.rop.levelForm.refused': 'Level tidak tersimpan',
  // BL-208 (DRC-19) [Proposed] — level saran
  'sst.rop.suggest.level': 'Saran: level {{level}} ({{method}}), karena {{reason}}.',
  'sst.rop.suggest.noLevel': 'Saran: {{method}}, karena {{reason}}.',
  'sst.rop.suggest.none': 'Tidak ada level yang disarankan.',
  'sst.rop.suggest.method.manualOrder': 'Manual Order',
  'sst.rop.suggest.method.projectOrder': 'Project Order',
  'sst.rop.suggest.method.continuousReview': 'Continuous Review',
  'sst.rop.suggest.method.periodicReview': 'Periodic Review',
  'sst.rop.suggest.method.fixedOrder': 'Fixed Order',
  'sst.rop.suggest.method.exceptionBased': 'Exception Based, strategic buffer, tanpa level OSIP',
  'sst.rop.suggest.reason.tag': 'material ditandai {{tag}}',
  'sst.rop.suggest.reason.cvFluctuative':
    'CV {{cv}} sama dengan atau di atas {{threshold}} (fluktuatif)',
  'sst.rop.suggest.reason.cvStable': 'CV {{cv}} di bawah {{threshold}} (stabil)',
  'sst.rop.suggest.tag.pipo': 'PIPO',
  'sst.rop.suggest.tag.oneShot': 'one shot',
  'sst.rop.suggest.tag.festive': 'festive / uplift / CNY',
  'sst.rop.suggest.tag.commodity': 'komoditas',
  'sst.rop.suggest.gap.NO_TAG':
    'Tidak ada tag metode order di hub: ditentukan oleh pola permintaan.',
  'sst.rop.suggest.gap.NO_CV': 'Tidak ada CV: tidak ada SKU induk dengan permintaan.',
  'sst.rop.suggest.gap.NO_SOURCE':
    'Tidak ada sumber pembelian: tidak ada MPQ, jadi JIT (level 6) tidak diperiksa.',
  'sst.rop.suggest.gap.NO_CONSUMPTION':
    'Tidak ada konsumsi tercatat: tidak ada rasio MPQ, jadi JIT (level 6) tidak diperiksa.',
  'sst.rop.suggest.gap.NO_PALLET_MIX':
    'Rasio MPQ {{rate}} hari, {{max}} atau kurang (kontinu): JIT (level 6) memerlukan data pallet mix.',
  'sst.rop.suggest.proposed': 'Usulan: menunggu tinjauan pemilik ({{refs}})',
  'sst.rop.suggest.use': 'Pakai saran',
  'sst.rop.suggest.matches': 'Level yang berlaku sama dengan saran.',
  'sst.rop.guide.summary': 'Cara level disarankan',
  'sst.rop.guide.intro':
    'Hub memeriksa aturan ini dari atas ke bawah dan berhenti di aturan pertama yang berlaku. Hub hanya menyarankan level; Perencana Material yang mengaturnya.',
  'sst.rop.guide.col.step': 'Langkah',
  'sst.rop.guide.col.when': 'Jika',
  'sst.rop.guide.col.suggests': 'Saran',
  'sst.rop.guide.col.today': 'Di hub saat ini',
  'sst.rop.guide.when.tag': 'Material ditandai {{tag}}',
  'sst.rop.guide.when.cvFluctuative':
    'Tanpa tag, dan CV permintaan sama dengan atau di atas {{threshold}} (fluktuatif)',
  'sst.rop.guide.when.cvStable': 'Tanpa tag, dan CV permintaan di bawah {{threshold}} (stabil)',
  'sst.rop.guide.when.jit':
    'Periodic Review, MPQ ÷ konsumsi harian {{max}} hari atau kurang (produksi kontinu), dan 1 pallet mix HU = Ya',
  'sst.rop.guide.suggests.level': 'Level {{level}}, {{method}}',
  'sst.rop.guide.suggests.noLevel': '{{method}}',
  'sst.rop.guide.suggests.jit': 'Level 6, JIT',
  'sst.rop.guide.today.noTag': 'Belum dipakai: master material belum punya tag metode order.',
  'sst.rop.guide.today.used': 'Dipakai.',
  'sst.rop.guide.today.noPalletMix':
    'Tidak pernah disarankan: hub tidak punya data pallet mix. Ditampilkan sebagai kekurangan data.',
  'sst.rop.guide.noCv': 'Tanpa CV, tidak ada level yang disarankan.',
  'sst.rop.guide.fallbackNote':
    'Level 1 dan 2 tidak punya rumus ROP Fisik sendiri: hub menghitungnya dengan rumus level 4 dan menandainya. Material yang belum diatur berada di level {{defaultLevel}}.',
  'sst.rop.def.level':
    'Level OSIP: diatur per material oleh Perencana Material; material yang belum diatur berada di level 4 (pengisian ulang gudang). Level menentukan rumus ROP Fisik.',
  'sst.rop.def.rops':
    'ROP Order = cycle stock (LTP selama lead time) + safety order: input ZPE007, yang tidak dijalankan hub. ROP Fisik, level 3 dan 4 = permintaan harian × f dibulatkan ke atas ke MPQ, + pengaman; level 5 dibulatkan ke atas ke MDQ (MOQ sampai data master memuat MDQ); level 6 (JIT) = LTP 1 hari dibulatkan ke atas ke palet, tanpa pengaman.',
  'sst.rop.def.max':
    'Max = ROP Fisik dibulatkan ke atas ke koli (unit per palet) untuk pemasok lokal, atau ke MOQ untuk impor. Hanya membatasi call-off.',
  'sst.rop.def.supplier':
    'ROP Supplier dan ROP order to principal adalah titik pemesanan ulang di sisi pemasok. Titik pemesanan ulang pemasok sendiri di templat stok hanya ditampilkan sebagai acuan; tidak ada perhitungan yang membacanya.',
  'sst.rop.def.npd':
    'NPD: material dianggap baru sampai pesanan pertamanya diterima penuh (penerimaan barang). Selama itu, permintaan ROP Fisik-nya adalah LTP tertinggi 3 bulan ke depan. Produk transisi tidak dibedakan: data tidak memuat penandanya.'
};
