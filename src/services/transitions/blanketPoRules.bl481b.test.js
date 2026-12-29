// ─────────────────────────────────────────────────────────────────────────────
// BL-481b (CLO-7) — a blanket PO that runs out only says in which week it runs
// out (AC-9). The alert appears on the same day as before and its subject
// carries the run-out week; the removed "New PO needed by" and "Raise the next
// PO" texts are gone in English and Indonesian.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { blanketPoAlertSubjects, isNewPoDue, runningOut } from './blanketPoRules';
import { allBlanketPoRunOuts } from '../data/mock/inventoryReadModel';
import { callOffsEn, callOffsId } from '@lib/i18n/callOffs';
import { inventoryCapacityEn, inventoryCapacityId } from '@lib/i18n/inventoryCapacity';
import { TERM_LABEL_GLOSSARY } from '@lib/glossary';

const NOW = '2026-08-31T12:00:00.000Z';

describe('BL-481b — a blanket PO that runs out and its alert', () => {
  it('AC-9 — the alert shows the run-out week and appears on the same day; neither names a week for a new PO nor asks to raise one, in EN and ID', () => {
    const rows = allBlanketPoRunOuts();
    const subjects = blanketPoAlertSubjects(rows, NOW);
    // The alert appears for exactly the groups whose new-PO week is due as before.
    const due = runningOut(rows)
      .filter(({ last }) => last.projection.newPoBy !== null && isNewPoDue(last.projection))
      .map(({ last }) => last.poId);
    expect(subjects.map((s) => s.poId).sort()).toEqual(due.sort());
    expect(subjects.length).toBeGreaterThan(0);
    const s1 = subjects.find((s) => s.poId === 'po-s1-8801');
    expect(s1?.runOutWeek).toBe('2026-09-28');
    // The moment of the alert is unchanged: measured to the new-PO week.
    expect(s1?.daysToImpact).toBe(14);

    // The page's texts and the alert carry no "New PO needed by" / "Raise the next PO".
    for (const dict of [callOffsEn, callOffsId]) {
      expect(dict['co.runOut.newPoBy']).toBeUndefined();
      expect(dict['co.runOut.due']).toBeUndefined();
      expect(dict['co.runOut.nextInLine']).toBeDefined();
      expect(dict['co.runOut.subtitle']).not.toMatch(/new PO needed by|raise the next PO/i);
      expect(dict['co.runOut.subtitle']).not.toMatch(/PO baru diperlukan|Buat PO berikutnya/i);
    }
    for (const dict of [inventoryCapacityEn, inventoryCapacityId]) {
      expect(dict['inv.alerts.rule.blanketPoRunOut']).not.toMatch(/new PO|raise|PO baru|buat PO/i);
      expect(dict['inv.alerts.next.blanketPoRunOut']).toContain('{{week}}');
      expect(dict['inv.alerts.next.blanketPoRunOut']).not.toMatch(
        /new PO|raise|PO baru|buat PO|terbitkan/i
      );
    }
    // The glossary no longer carries "New PO needed by", and its run-out alert
    // asks for no new PO.
    expect(Object.keys(TERM_LABEL_GLOSSARY)).not.toContain('newPoNeededBy');
    expect(TERM_LABEL_GLOSSARY.alertBlanketPoRunOut.label.en).toBe('A blanket PO runs out soon');
    expect(TERM_LABEL_GLOSSARY.alertBlanketPoRunOut.en).not.toMatch(
      /raise the next PO|new PO needed/i
    );
    expect(TERM_LABEL_GLOSSARY.alertBlanketPoRunOut.id).not.toMatch(
      /buat PO berikutnya|PO baru diperlukan/i
    );
  });
});
