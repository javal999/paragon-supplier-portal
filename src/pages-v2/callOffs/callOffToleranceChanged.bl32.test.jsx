// BL-32 / BL-463a — a call-off confirmation's approval is decided when the
// supplier sends it; the findings are re-read under the rule now. After the
// tolerance is retired (CLO-4 BR-05) a recorded acceptance can disagree with
// the rule now. The tag must show the RECORDED verdict and say what today's
// rule would decide — never "Awaiting Approval" beside "accepted" with no
// explanation.
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders, BUYER } from '@test/test-utils';
import { ToleranceFindings, ToleranceTags, toleranceDrift } from './callOffDisplay';
/** @import { ToleranceCheck } from '@services/transitions/callOffRules' */

const differs = /** @type {ToleranceCheck} */ (
  /** @type {unknown} */ ({
    findings: [{ kind: 'over', needsApproval: true, qty: 408, pct: 5.1 }]
  })
);
const exact = /** @type {ToleranceCheck} */ (
  /** @type {unknown} */ ({
    findings: [{ kind: 'asRequested', needsApproval: false }]
  })
);

describe('BL-32 / BL-463a · call-off tags keep the recorded verdict when the rule differs', () => {
  it('toleranceDrift: agreement is null; both disagreements are named', () => {
    expect(toleranceDrift(differs, 'awaiting')).toBeNull();
    expect(toleranceDrift(exact, 'auto')).toBeNull();
    expect(toleranceDrift(exact, 'awaiting')).toBe('nowAccepted');
    expect(toleranceDrift(differs, 'auto')).toBe('nowNeedsApproval');
  });

  it('accepted automatically, now differing from the request: tag says "accepted" and the note explains', () => {
    renderWithProviders(<ToleranceTags check={differs} uom="PCS" approval="auto" testId="t" />, {
      identity: BUYER
    });
    expect(screen.getByTestId('t').textContent).toMatch(/, accepted/);
    expect(screen.getByTestId('t-changed').textContent).toMatch(/waits for PTI approval/);
  });

  it('the detail panel shows the same note, and only for a recorded verdict that differs', () => {
    renderWithProviders(
      <>
        <ToleranceFindings
          check={differs}
          uom="PCS"
          needDate="2026-09-10"
          approval="auto"
          testId="old"
        />
        <ToleranceFindings
          check={differs}
          uom="PCS"
          needDate="2026-09-10"
          approval="awaiting"
          testId="now"
        />
      </>,
      { identity: BUYER }
    );
    expect(screen.getByTestId('old-changed').textContent).toMatch(/recorded acceptance stands/);
    expect(screen.queryByTestId('now-changed')).toBeNull();
  });

  it('when record and rule agree, no note is shown (known-good control)', () => {
    renderWithProviders(
      <ToleranceTags check={differs} uom="PCS" approval="awaiting" testId="t" />,
      {
        identity: BUYER
      }
    );
    expect(screen.getByTestId('t').textContent).toMatch(/needs approval/);
    expect(screen.queryByTestId('t-changed')).toBeNull();
  });
});
