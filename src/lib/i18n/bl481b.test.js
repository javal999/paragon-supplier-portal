// ─────────────────────────────────────────────────────────────────────────────
// BL-481b (CLO-7) — AC-6: no text on the pages calls the DA shortage a PR, an
// additional PO or an order, in English and Indonesian. The ROP Order and the
// "ROP Order decides the new order" note are the required wording.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { demandAnticipationEn, demandAnticipationId } from './demandAnticipation';
import {
  demandAnticipationHistoryEn,
  demandAnticipationHistoryId
} from './demandAnticipationHistory';
import { whatIfSandboxEn, whatIfSandboxId } from './whatIfSandbox';
import { supplyGapEn, supplyGapId } from './supplyGap';
import { callOffsEn, callOffsId } from './callOffs';
import { hubEn, hubId } from './hub';
import { inventoryCapacityEn, inventoryCapacityId } from './inventoryCapacity';

describe('BL-481b — AC-6, no text calls the DA shortage a PR, an additional PO or an order', () => {
  it('the shortage and surplus texts of the DA page, history and sandbox, in EN and ID', () => {
    const en = [
      demandAnticipationEn['demandAnt.check.shortfall'],
      demandAnticipationEn['demandAnt.check.surplus'],
      demandAnticipationEn['demandAnt.check.surplusPartly'],
      demandAnticipationEn['demandAnt.howItWorks'],
      demandAnticipationHistoryEn['daHist.shortage'],
      demandAnticipationHistoryEn['daHist.surplus'],
      whatIfSandboxEn['whatIf.againstPlan.shortage'],
      whatIfSandboxEn['whatIf.againstPlan.surplus']
    ];
    for (const text of en) {
      expect(text).toBeDefined();
      expect(text).not.toMatch(/\bPR\b|\bPO\b|additional PO|recommend|raise/i);
    }
    const id = [
      demandAnticipationId['demandAnt.check.shortfall'],
      demandAnticipationId['demandAnt.check.surplus'],
      demandAnticipationId['demandAnt.check.surplusPartly'],
      demandAnticipationId['demandAnt.howItWorks'],
      demandAnticipationHistoryId['daHist.shortage'],
      demandAnticipationHistoryId['daHist.surplus'],
      whatIfSandboxId['whatIf.againstPlan.shortage'],
      whatIfSandboxId['whatIf.againstPlan.surplus']
    ];
    for (const text of id) {
      expect(text).toBeDefined();
      expect(text).not.toMatch(/\bPR\b|\bPO\b|PO tambahan|rekomendasikan|buat di SAP/i);
    }
  });

  it('the ROP Fisik missing quantity and the blanket run-out texts keep no PR or new PO request', () => {
    for (const dict of [callOffsEn, callOffsId]) {
      expect(dict['co.trigger.pr.title']).not.toMatch(/PR|PO baru|buat/i);
      expect(dict['co.trigger.pr.intro']).not.toMatch(/recommend|PR|merekomendasikan/i);
      expect(dict['co.trigger.pr.create']).not.toMatch(/PR|PO baru|buat/i);
    }
    for (const dict of [hubEn, hubId]) {
      expect(dict['hub.home.task.ropFisikPr']).not.toMatch(/PR|PO baru|buat/i);
    }
    for (const dict of [inventoryCapacityEn, inventoryCapacityId]) {
      expect(dict['inv.alerts.next.blanketPoRunOut']).not.toMatch(/new PO|raise|PO baru|buat/i);
    }
  });

  it('a quantity no open PO covers carries "ROP Order decides the new order"', () => {
    expect(supplyGapEn['supplyGap.proposal.newPo']).toContain('ROP Order decides the new order');
    expect(supplyGapEn['supplyGap.proposal.newPoHint']).toContain(
      'ROP Order decides the new order'
    );
    expect(whatIfSandboxEn['whatIf.ropOrderDecides']).toBe('ROP Order decides the new order.');
    expect(demandAnticipationHistoryEn['daHist.ropOrderDecides']).toBe(
      'ROP Order decides the new order.'
    );
    expect(supplyGapId['supplyGap.proposal.newPo']).toContain(
      'ROP Order yang menentukan pesanan baru'
    );
    expect(whatIfSandboxId['whatIf.ropOrderDecides']).toBe(
      'ROP Order yang menentukan pesanan baru.'
    );
    expect(demandAnticipationHistoryId['daHist.ropOrderDecides']).toBe(
      'ROP Order yang menentukan pesanan baru.'
    );
  });

  it('the sandbox input newPoPrev now means POs really placed; it has the incoming and process-order inputs', () => {
    expect(whatIfSandboxEn['whatIf.in.newPoPrev']).toBe('POs placed last week');
    expect(whatIfSandboxId['whatIf.in.newPoPrev']).not.toMatch(/tambahan/i);
    expect(whatIfSandboxEn['whatIf.in.incoming']).toBe('Call-offs on their way');
    expect(whatIfSandboxEn['whatIf.in.processOrder']).toMatch(/Process order/);
    expect(whatIfSandboxId['whatIf.in.processOrder']).toMatch(/Process order/);
  });
});
