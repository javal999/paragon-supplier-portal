// ────────────────────────────────────────────────────────────────────────────
// BL-461b (task 11B) AC-11, AC-12, AC-14 — the new call-off form shows the
// missing quantity and the new PO quantity from ROP Order with its parts, the
// four stages of "on their way", the 0 text, and the no-ROP text.
// ────────────────────────────────────────────────────────────────────────────

import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import i18n from '@lib/i18n';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { emptyIncomingParts } from '@services/transitions/callOffRules';
import { allDemandAnticipation } from '@services/data/mock/demandAnticipationReadModel';
import NewPoSuggestion from './NewPoSuggestion';
/** @import { IncomingParts } from '@services/transitions/callOffRules' */

beforeEach(async () => {
  await i18n.changeLanguage('en');
});
afterEach(async () => {
  await i18n.changeLanguage('en');
});

const basePlan = () => {
  const row = allDemandAnticipation().find(
    (r) => r.supplierId === 'sup-012' && r.materialCode === 'PK-PETB-8801'
  );
  if (!row) throw new Error('fixture DA row sup-012 PK-PETB-8801');
  return row.plan;
};

const flagsWith = (/** @type {string[]} */ extra) => [
  ...basePlan().flags.filter(
    (f) => f !== 'PROCESS_ORDER_NOT_AVAILABLE' && f !== 'OSPR_NOT_AVAILABLE'
  ),
  ...extra
];

/** Incoming parts totalling 100 across the four stages: 10, 20, 30, 40. */
const parts100 = () => {
  /** @type {IncomingParts} */
  const parts = emptyIncomingParts();
  return {
    total: 100,
    stages: {
      notConfirmed: { ...parts.stages.notConfirmed, qty: 10 },
      confirmedNotSent: { ...parts.stages.confirmedNotSent, qty: 20 },
      sent: { ...parts.stages.sent, qty: 30 },
      waitingQc: { ...parts.stages.waitingQc, qty: 40 }
    }
  };
};

/**
 * @param {{ plan: import('@services/transitions/demandAnticipationRules').RollingDaFigure | null }} props
 */
const render = ({ plan }) =>
  renderWithProviders(
    <NewPoSuggestion missing={800} supplierId="sup-011" materialCode="RM-X" uom="KG" plan={plan} />,
    { identity: BUYER }
  );

describe('AC-11 — the missing quantity and the new PO quantity from ROP Order, with its parts', () => {
  it('AC-11: 800 missing, ROP Order 710, stock 200, open PO 300 → New PO needed: 210, with every part', () => {
    const plan = {
      ...basePlan(),
      ropOrder: 710,
      cycleStock: 500,
      leadTimeWeeks: 4,
      safetyOrder: 150,
      protectionBuffer: 40,
      strategicBuffer: 20,
      soh: 200,
      ospo: 300,
      incoming: 0,
      ospr: 0,
      processOrder: 0,
      pr: 210,
      flags: flagsWith(['PROCESS_ORDER_NOT_AVAILABLE', 'OSPR_NOT_AVAILABLE']),
      incomingParts: emptyIncomingParts()
    };
    render({ plan });
    expect(screen.getByTestId('calloff-new-not-covered')).toHaveTextContent(
      'The open POs do not cover 800'
    );
    expect(screen.getByTestId('calloff-new-po-qty')).toHaveTextContent('New PO needed: 210');
    expect(screen.getByTestId('calloff-new-part-rop')).toHaveTextContent('ROP Order');
    expect(screen.getByTestId('calloff-new-part-rop')).toHaveTextContent('710');
    expect(screen.getByTestId('calloff-new-part-cycle')).toHaveTextContent('500');
    expect(screen.getByTestId('calloff-new-part-cycle')).toHaveTextContent('4');
    expect(screen.getByTestId('calloff-new-part-safety')).toHaveTextContent('150');
    expect(screen.getByTestId('calloff-new-part-buffers')).toHaveTextContent('60');
    expect(screen.getByTestId('calloff-new-part-process')).toHaveTextContent('Not available');
    expect(screen.getByTestId('calloff-new-part-soh')).toHaveTextContent('200');
    expect(screen.getByTestId('calloff-new-part-ospo')).toHaveTextContent('300');
    expect(screen.getByTestId('calloff-new-part-incoming')).toHaveTextContent('0');
    expect(screen.getByTestId('calloff-new-part-ospr')).toHaveTextContent('Not available');
    // The 4 stages of "on their way".
    expect(screen.getByTestId('calloff-new-stage-notConfirmed')).toHaveTextContent(
      'Not confirmed yet'
    );
    expect(screen.getByTestId('calloff-new-stage-confirmedNotSent')).toHaveTextContent(
      'Confirmed, not sent'
    );
    expect(screen.getByTestId('calloff-new-stage-sent')).toHaveTextContent('Sent');
    expect(screen.getByTestId('calloff-new-stage-waitingQc')).toHaveTextContent('Waiting for QC');
    // Process order unknown: the "starts next week" note is not shown.
    expect(screen.queryByTestId('calloff-new-cycle-next-week')).toBeNull();
    expect(screen.getByTestId('calloff-new-po-link').getAttribute('href')).toBe(
      '/buyer/demand-anticipation?supplier=sup-011&material=RM-X'
    );
  });

  it('AC-11: with a process order of 50 and call-offs of 100 on their way it is 160, and the need starts next week', () => {
    const plan = {
      ...basePlan(),
      ropOrder: 710,
      cycleStock: 500,
      leadTimeWeeks: 4,
      safetyOrder: 150,
      protectionBuffer: 40,
      strategicBuffer: 20,
      soh: 200,
      ospo: 300,
      incoming: 100,
      ospr: 0,
      processOrder: 50,
      pr: 160,
      flags: flagsWith(['OSPR_NOT_AVAILABLE']),
      incomingParts: parts100()
    };
    render({ plan });
    expect(screen.getByTestId('calloff-new-po-qty')).toHaveTextContent('New PO needed: 160');
    expect(screen.getByTestId('calloff-new-part-process')).toHaveTextContent('50');
    expect(screen.getByTestId('calloff-new-cycle-next-week')).toHaveTextContent(
      'The need over the lead time starts next week'
    );
    expect(screen.getByTestId('calloff-new-stage-notConfirmed')).toHaveTextContent('10');
    expect(screen.getByTestId('calloff-new-stage-confirmedNotSent')).toHaveTextContent('20');
    expect(screen.getByTestId('calloff-new-stage-sent')).toHaveTextContent('30');
    expect(screen.getByTestId('calloff-new-stage-waitingQc')).toHaveTextContent('40');
  });
});

describe('AC-12 — ROP Order needs no new PO now', () => {
  it('AC-12: stock 500 gives 0: the form says ROP Order needs no new PO now and still shows 800 not covered', () => {
    const plan = {
      ...basePlan(),
      ropOrder: 710,
      cycleStock: 500,
      leadTimeWeeks: 4,
      safetyOrder: 150,
      protectionBuffer: 40,
      strategicBuffer: 20,
      soh: 500,
      ospo: 300,
      incoming: 0,
      ospr: 0,
      processOrder: 0,
      pr: 0,
      flags: flagsWith(['PROCESS_ORDER_NOT_AVAILABLE', 'OSPR_NOT_AVAILABLE']),
      incomingParts: emptyIncomingParts()
    };
    render({ plan });
    expect(screen.getByTestId('calloff-new-no-po-needed')).toHaveTextContent(
      'ROP Order needs no new PO now'
    );
    expect(screen.queryByTestId('calloff-new-po-qty')).toBeNull();
    expect(screen.getByTestId('calloff-new-not-covered')).toHaveTextContent(
      'The open POs do not cover 800'
    );
    expect(screen.getByTestId('calloff-new-po-link').getAttribute('href')).toBe(
      '/buyer/demand-anticipation?supplier=sup-011&material=RM-X'
    );
  });
});

describe('AC-14 — a supplier and material without a ROP Order figure', () => {
  it('AC-14: the form shows no new PO quantity and says that there is no ROP Order', () => {
    render({ plan: null });
    expect(screen.getByTestId('calloff-new-not-covered')).toHaveTextContent(
      'The open POs do not cover 800'
    );
    expect(screen.getByTestId('calloff-new-no-rop')).toHaveTextContent(/no ROP Order/);
    expect(screen.queryByTestId('calloff-new-po-qty')).toBeNull();
    expect(screen.queryByTestId('calloff-new-po-link')).toBeNull();
  });
});
