// ─────────────────────────────────────────────────────────────────────────────
// BL-482a (CLO-8) — the Free to call off explanation says a call-off without an
// answer is not subtracted, and the waiting copy exists in EN and ID.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { TERM_LABEL_GLOSSARY } from './index';
import { stockSimulationEn, stockSimulationId } from '@lib/i18n/stockSimulation';

describe('BL-482a · Free to call off explanation and EN/ID copy', () => {
  it('requirement 6 · the explanation says a call-off without an answer is not subtracted in EN and ID', () => {
    const entry = TERM_LABEL_GLOSSARY.freeToCallOff;
    expect(entry.en).toMatch(/without an answer is not subtracted/i);
    expect(entry.id).toMatch(/belum dijawab tidak dikurangi/i);
  });

  it('the waiting quantity copy exists in EN and ID', () => {
    expect(stockSimulationEn['sim.waitingForAnswer']).toBe(
      'Waiting for an answer: {{qty}} {{uom}}'
    );
    expect(stockSimulationId['sim.waitingForAnswer']).toBe('Menunggu jawaban: {{qty}} {{uom}}');
    expect(stockSimulationEn['sim.waitingForAnswerLarger']).toMatch(
      /larger than free to call off/i
    );
    expect(stockSimulationId['sim.waitingForAnswerLarger']).toMatch(/lebih besar/i);
    expect(Object.keys(stockSimulationId).sort()).toEqual(Object.keys(stockSimulationEn).sort());
  });
});
