// ────────────────────────────────────────────────────────────────────────────
// SDC-2b — the P1 supplier-surface hooks (reads + the ONE governed write).
//
// READS (scoped react-query over the SDC module, keyed under 'sdc' + scopeKey):
//   · useOwnForecastLines — the current publication's lines fanned to THIS
//     supplier, read THROUGH the FLAG-2 gate: `supplierVisiblePublications()`
//     admits only LIVE publications, so the governed lane is EMPTY today (every
//     fixture is SIMULATED) and the page falls back to the explicitly-marked
//     sample path. When F1 real identities + a LIVE feed land, the gate is
//     already in this read path — the demo exemption collapses by construction.
//   · useOwnRequirementResponses — the supplier's OWN submissions
//     (own-facts-only, FORK-3b-C: status ONLY, no rank/score/consolidation —
//     those need sibling data scoping hides).
//
// SCOPING (SDC-4c — DONE): the P1 own-reads now go through
// `svc.collaboration.*` (SDC-4b), so per-supplier isolation is SERVICE-LEVEL —
// the same scoping-contract guarantee the procurement reads already have. Hook
// names + return shapes are unchanged, so callers (SupplierForecasts) are
// untouched. The two NON-own reads that stay fixture-derived here — forecast
// lines (through the FLAG-2 gate) and collaborated materials (master data) — are
// not supplier-written, so they are not part of the collaboration read seam.
//
// WRITE: useRequirementResponseSubmit — dispatches t_requirementresponse_submit
// (the SHARED channel-agnostic write-path, DEC-COMMS-PRIMARY) through the
// command seam; on a non-failed outcome it invalidates THIS scope's 'sdc'
// reads so My-responses re-derives from the mutated store.
// ────────────────────────────────────────────────────────────────────────────

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDataService } from '../data/DataServiceContext';
import { useCurrentIdentity } from '@context/CurrentIdentityContext';
import { useServiceQuery, scopeKey } from './useServiceQuery';
import { showUtNames } from '../data/mock/withUtNames';
// CP-2 · B1 — the ONE master lookup; no page re-derives its own join.
/** @import { CollaboratedMaterial } from '../sdc' */
import {
  FORECAST_PUBLICATIONS,
  SUPPLIER_MATERIAL_RELATIONSHIPS,
  currentPublication,
  supplierVisiblePublications,
  ownCollaboratedMaterials,
  labelOf,
  uomOf
} from '../sdc';
// SDC-4c — the P1 own-shipments view type is the shared SDC one (promoted in
// SDC-4b); re-exported so callers keep importing it from this hooks module.
/** @typedef {import('../sdc').IncomingShipmentView} IncomingShipmentView */
/** @import { ForecastLine, ForecastPublication, IncomingShipmentView, InventoryDeclaration, RequirementResponse, Uom } from '../sdc' */
/** @import { ASN, CommandResult, QueryScope } from '../data/types' */

/**
 * @typedef {object} OwnForecastLinesRead
 * @property {ForecastPublication | null} publication -  The current governed snapshot rendered (null when nothing to show).
 * @property {readonly ForecastLine[]} lines -  ONLY this supplier's fanned lines of that publication.
 * @property {boolean} liveFeed FLAG-2 verdict for the render path: true only when the publication came
 *   through `supplierVisiblePublications()` (a LIVE feed). False = the sample
 *   fallback — the page MUST render its honest sample marking.
 */

/** The supplier's own fanned lines of the current publication, read through
 *  the FLAG-2 gate (LIVE-only governed lane; SIMULATED sample fallback). */
export function useOwnForecastLines() {
  return /** @type {typeof useServiceQuery<OwnForecastLinesRead>} */ (useServiceQuery)(
    ['sdc', 'ownForecastLines'],
    async (_svc, scope) => {
      // The governed lane: only LIVE publications may reach a supplier at all.
      const live = supplierVisiblePublications(FORECAST_PUBLICATIONS);
      const liveFeed = live.length > 0;
      // Sample fallback (operator-demo path): the SIMULATED fixtures render
      // ONLY under the page's explicit sample marking — never as if real.
      const publication = currentPublication(liveFeed ? live : FORECAST_PUBLICATIONS);
      const lines =
        publication && scope.supplierId
          ? publication.lines
              .filter((l) => l.supplierId === scope.supplierId)
              .slice()
              .sort(
                (a, b) =>
                  a.periodBucket.localeCompare(b.periodBucket) ||
                  a.materialCode.localeCompare(b.materialCode)
              )
          : [];
      return showUtNames({ publication, lines, liveFeed });
    }
  );
}

/** The supplier's OWN requirement responses, latest first (own-facts-only,
 *  status-only). Service-scoped (SDC-4c). */
export function useOwnRequirementResponses() {
  return /** @type {typeof useServiceQuery<readonly RequirementResponse[]>} */ (useServiceQuery)(
    ['sdc', 'ownRequirementResponses'],
    async (svc, scope) => (await svc.collaboration.getOwnRequirementResponses(scope)).items
  );
}

// The buyer-consolidation scopeKey — the P2 reads (SDC-4d) are keyed under it.
const BUYER_SCOPE_KEY = scopeKey({ personaType: 'buyer', supplierId: null });

// Invalidation on an SDC write: refresh the writer's OWN scope AND the
// buyer-consolidation scope (SDC-4d cross-scope wiring). A supplier declare /
// confirm must re-derive the buyer's P2 (a WARM buyer cache in the same session;
// a persona switch already runs a fresh buyer query that reads the live store —
// so this matters mainly for same-session staleness). Another SUPPLIER's cache
// is still never disturbed — only the writer's own reads + the shared buyer view.
function useInvalidateSdc() {
  const qc = useQueryClient();
  return /** @param {QueryScope} scope */ (scope) => {
    const key = scopeKey(scope);
    qc.invalidateQueries({
      predicate: (q) => {
        if (q.queryKey[0] !== 'sdc') return false;
        const last = q.queryKey[q.queryKey.length - 1];
        return last === key || last === BUYER_SCOPE_KEY;
      }
    });
  };
}

/**
 * @typedef {object} RequirementResponseSubmitVars
 * @property {Record<string, unknown>} payload -  The t_requirementresponse_submit payload (built by
 *    `buildRequirementResponsePayload` — never hand-assembled in a page).
 * @property {string} [causationId] -  SDC-3b — the SubmissionSession audit anchor (`causationAnchor()`), passed
 *    by commands 2..n of a multi-object visit so their DR-10 events group with
 *    the first. Absent for the visit's FIRST dispatch (it becomes the anchor).
 */

/** Confirm a published forecast line (fires the `creation` verb
 *  `t_requirementresponse_submit` — supplier-owned, line-grain scoped). */
export function useRequirementResponseSubmit() {
  const svc = useDataService();
  const { identity } = useCurrentIdentity();
  /** @type {QueryScope} */
  const scope = {
    personaType: identity.personaType,
    supplierId: identity.supplierId,
    businessRoles: identity.businessRoles,
    actor: identity.actor
  };
  const invalidate = useInvalidateSdc();

  return /** @type {typeof useMutation<CommandResult, Error, RequirementResponseSubmitVars>} */ (
    useMutation
  )({
    mutationFn: ({ payload, causationId }) =>
      svc.commands.dispatch(
        scope,
        {
          transitionId: 't_requirementresponse_submit',
          entity: 'requirementResponse',
          payload
        },
        causationId
      ),
    onSuccess: (result) => {
      if (result.status !== 'failed') invalidate(scope);
    }
  });
}

/** Acknowledge a visibility-only line (SDC-2b-EXT — fires the `creation` verb
 *  `t_requirementresponse_acknowledge`; class-guarded, NO commitment qty). */
export function useRequirementResponseAcknowledge() {
  const svc = useDataService();
  const { identity } = useCurrentIdentity();
  /** @type {QueryScope} */
  const scope = {
    personaType: identity.personaType,
    supplierId: identity.supplierId,
    businessRoles: identity.businessRoles,
    actor: identity.actor
  };
  const invalidate = useInvalidateSdc();

  return /** @type {typeof useMutation<CommandResult, Error, RequirementResponseSubmitVars>} */ (
    useMutation
  )({
    mutationFn: ({ payload, causationId }) =>
      svc.commands.dispatch(
        scope,
        {
          transitionId: 't_requirementresponse_acknowledge',
          entity: 'requirementResponse',
          payload
        },
        causationId
      ),
    onSuccess: (result) => {
      if (result.status !== 'failed') invalidate(scope);
    }
  });
}

/**
 * PF-1b — SUBMIT A DRAFTED CONFIRMATION (`t_requirementresponse_promote`,
 * Draft → Submitted).
 *
 * ⚠️ THIS IS THE ACT THAT PUTS A COMMITMENT IN FRONT OF A PLANNER, not a status
 * relabel: `consolidationRows` skips `Draft` outright, so until this fires the
 * buyer's board still reads `awaiting` for the line. The store stamps
 * `submittedAt` on this crossing — the draft never had one.
 */
export function useRequirementResponsePromote() {
  const svc = useDataService();
  const { identity } = useCurrentIdentity();
  /** @type {QueryScope} */
  const scope = {
    personaType: identity.personaType,
    supplierId: identity.supplierId,
    businessRoles: identity.businessRoles,
    actor: identity.actor
  };
  const invalidate = useInvalidateSdc();

  return /** @type {typeof useMutation<CommandResult, Error, { responseId: string }>} */ (
    useMutation
  )({
    mutationFn: ({ responseId }) =>
      svc.commands.dispatch(scope, {
        transitionId: 't_requirementresponse_promote',
        entity: 'requirementResponse',
        entityId: responseId
      }),
    onSuccess: (result) => {
      if (result.status !== 'failed') invalidate(scope);
    }
  });
}

// ─── SDC-3b — the two additional supplier objects (reads + governed writes) ───

/** One collaborated material, joined with the master for display + the uom the
 *  target will assign (shown read-only — the supplier never picks a unit).
 *
 *  CP-2 · B1 — `uom` is NULLABLE. A collaborated pair comes from relationships ∪
 *  publications, which the master does not gate, so the join CAN miss. It used
 *  to default to 'KG'. A LABEL miss is honestly answered by echoing the code (a
 *  reader sees the token the data carried); a UNIT miss is not — it fabricates a
 *  claim with arithmetic consequences. `null` here renders as the em-dash, and
 *  the write verb refuses UNKNOWN_MATERIAL rather than storing a guessed unit. */
/**
 * @typedef {CollaboratedMaterial & {
 *     readonly label: string;
 *     readonly uom: Uom | null;
 *   }} CollaboratedMaterialView
 */

/** The supplier's collaborated materials (the (i)∪(ii) set the declare/report
 *  commands authorise), joined with the master. Page-level own-scope (SDC-4
 *  moves this behind a service read). */
export function useOwnCollaboratedMaterials() {
  return /** @type {typeof useServiceQuery<readonly CollaboratedMaterialView[]>} */ (
    useServiceQuery
  )(['sdc', 'ownCollaboratedMaterials'], async (_svc, scope) => {
    if (!scope.supplierId) return [];
    const materials = ownCollaboratedMaterials(
      SUPPLIER_MATERIAL_RELATIONSHIPS,
      FORECAST_PUBLICATIONS,
      scope.supplierId
    ).map((m) => {
      const unit = uomOf(m.materialCode);
      return {
        ...m,
        label: labelOf(m.materialCode),
        uom: unit.ok ? unit.uom : null
      };
    });
    return showUtNames(materials);
  });
}

/** The supplier's CURRENT SOH per material — the most-recently-declared snapshot
 *  for each material (own-facts-only; a snapshot, not a running total). "Latest"
 *  is by store-insertion recency, NOT `declaredAt` (SDC-4a ruling c: a fresh
 *  declare wins over a future-dated seed). Service-scoped (SDC-4c); sorted by
 *  material code by the service. */
export function useOwnInventoryDeclarations() {
  return /** @type {typeof useServiceQuery<readonly InventoryDeclaration[]>} */ (useServiceQuery)(
    ['sdc', 'ownInventoryDeclarations'],
    async (svc, scope) => (await svc.collaboration.getOwnInventoryDeclarations(scope)).items
  );
}

/** The supplier's OWN reported shipments (own-facts-only), newest first, each
 *  with its display lifecycle resolved. A to-paragon leg's lifecycle is DERIVED
 *  from the linked ASN's live status (the ASN machine is the SoR for that leg).
 *  Service-scoped + display-derived (SDC-4c). */
export function useOwnIncomingShipments() {
  return /** @type {typeof useServiceQuery<readonly IncomingShipmentView[]>} */ (useServiceQuery)(
    ['sdc', 'ownIncomingShipments'],
    async (svc, scope) => (await svc.collaboration.getOwnIncomingShipments(scope)).items
  );
}

/** The supplier's OWN ASNs — the to-paragon link picker source (the leg links an
 *  own ASN, never a free-typed ref; asnRef resolves server-side). Service-scoped
 *  (SDC-4c). */
export function useOwnSupplierAsns() {
  return /** @type {typeof useServiceQuery<readonly ASN[]>} */ (useServiceQuery)(
    ['sdc', 'ownSupplierAsns'],
    async (svc, scope) => (await svc.collaboration.getOwnSupplierAsns(scope)).items
  );
}

/**
 * @typedef {object} SdcObjectDispatchVars
 * @property {Record<string, unknown>} payload -  The command payload (built by an `objectSubmitModels` builder).
 * @property {string} [causationId] -  SDC-3b — the SubmissionSession audit anchor (see RequirementResponseSubmitVars).
 */

/** The supplier reports an incoming shipment (fires `t_incomingshipment_report`). */
export function useIncomingShipmentReport() {
  const svc = useDataService();
  const { identity } = useCurrentIdentity();
  /** @type {QueryScope} */
  const scope = {
    personaType: identity.personaType,
    supplierId: identity.supplierId,
    businessRoles: identity.businessRoles,
    actor: identity.actor
  };
  const invalidate = useInvalidateSdc();

  return /** @type {typeof useMutation<CommandResult, Error, SdcObjectDispatchVars>} */ (
    useMutation
  )({
    mutationFn: ({ payload, causationId }) =>
      svc.commands.dispatch(
        scope,
        {
          transitionId: 't_incomingshipment_report',
          entity: 'incomingShipment',
          payload
        },
        causationId
      ),
    onSuccess: (result) => {
      if (result.status !== 'failed') invalidate(scope);
    }
  });
}

// ── WAVE D — the incoming-shipment ADVANCE verbs (ship / arrive / cancel) ─────
//
// ⚠️ **THEY TAKE AN `entityId`, NOT A PAYLOAD, AND THAT IS DERIVED RATHER THAN
// ASSUMED.** All three declare `requiredFields: []` and `policyHooks: []`. In
// particular `t_incomingshipment_cancel` carries NO reason field — a
// cancellation reason would be a value NO MACHINE READS, invented by the
// surface. Wave C's `ReasonPanel` is therefore deliberately NOT reused here;
// reusing it would put a required-looking box in front of an act whose schema
// asks for nothing.
//
// ⚠️ **AND THEY DELIBERATELY DO NOT RIDE THE SubmissionSession ENVELOPE.** That
// envelope correlates the CREATION commands of one supplier visit (addendum §5
// — three declarable object KINDS). An advance is not a declared object; it
// mutates one that already exists. Recording it as a session attempt would put
// a state change in a register whose whole shape is "what did this visit
// submit". DR-10 still audits every one of them through the dispatcher.

/** One advance against a leg already in the store — the id is the store id
 *  (`ish-…`), NEVER an `asnRef`. The two key spaces are disjoint (measured:
 *  ish ids ∩ asnNumbers = 0), so a wrong key here resolves nothing and returns
 *  SCOPE_DENIED rather than failing loudly at the field. */
/**
 * @typedef {object} IncomingShipmentAdvanceVars
 * @property {string} shipmentId -  `IncomingShipment.id` — the store key `readState` resolves.
 */

/** The three advance verbs share one dispatch shape; only the transition id
 *  differs. Built from a factory so the three cannot drift apart — and so the
 * @param {string} transitionId
 *  entity, the scope and the invalidation are written once. */
function useIncomingShipmentAdvance(transitionId) {
  const svc = useDataService();
  const { identity } = useCurrentIdentity();
  /** @type {QueryScope} */
  const scope = {
    personaType: identity.personaType,
    supplierId: identity.supplierId,
    businessRoles: identity.businessRoles,
    actor: identity.actor
  };
  const invalidate = useInvalidateSdc();

  return /** @type {typeof useMutation<CommandResult, Error, IncomingShipmentAdvanceVars>} */ (
    useMutation
  )({
    mutationFn: ({ shipmentId }) =>
      svc.commands.dispatch(scope, {
        transitionId,
        entity: 'incomingShipment',
        entityId: shipmentId
      }),
    onSuccess: (result) => {
      if (result.status !== 'failed') invalidate(scope);
    }
  });
}

/** The leg departs: Booked → Shipped (`incomingshipment:ship`). */
export function useIncomingShipmentShip() {
  return useIncomingShipmentAdvance('t_incomingshipment_ship');
}

/** The leg arrives: Shipped → Arrived (`incomingshipment:arrive`). */
export function useIncomingShipmentArrive() {
  return useIncomingShipmentAdvance('t_incomingshipment_arrive');
}

/** An in-flight leg is called off: Booked | Shipped → Cancelled
 *  (`incomingshipment:cancel`). */
export function useIncomingShipmentCancel() {
  return useIncomingShipmentAdvance('t_incomingshipment_cancel');
}

/**
 * @typedef {object} IncomingShipmentTrackVars
 * @property {string} shipmentId -  `IncomingShipment.id` (`ish-…`).
 * @property {string} trackingUrl -  The link the supplier typed (`https://` only; the policy decides).
 */

/** PEX-16 (BL-279) — record the tracking link of a principal-to-supplier leg
 *  (`incomingshipment:track`, state-preserving). Like the advance verbs it acts
 *  on a leg already in the store and does not ride the SubmissionSession. */
export function useIncomingShipmentTrack() {
  const svc = useDataService();
  const { identity } = useCurrentIdentity();
  /** @type {QueryScope} */
  const scope = {
    personaType: identity.personaType,
    supplierId: identity.supplierId,
    businessRoles: identity.businessRoles,
    actor: identity.actor
  };
  const invalidate = useInvalidateSdc();

  return /** @type {typeof useMutation<CommandResult, Error, IncomingShipmentTrackVars>} */ (
    useMutation
  )({
    mutationFn: ({ shipmentId, trackingUrl }) =>
      svc.commands.dispatch(scope, {
        transitionId: 't_incomingshipment_track',
        entity: 'incomingShipment',
        entityId: shipmentId,
        payload: { trackingUrl }
      }),
    onSuccess: (result) => {
      if (result.status !== 'failed') invalidate(scope);
    }
  });
}
