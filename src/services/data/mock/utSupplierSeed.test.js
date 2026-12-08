// The user-test setup leaves the records as Script S4.P1 and S8.P1 expect them.
import { beforeEach, describe, expect, it } from 'vitest';
import { seedUserTestSetup } from './utSupplierSeed';
import { callOffStore } from './stores/callOffStore';
import { pendingDelay } from '../../transitions/callOffRules';
/** @import { CallOff } from '../types' */

const row = (/** @type {string} */ id) => /** @type {CallOff} */ (callOffStore.get(id));
const awaiting = () =>
  callOffStore
    .all()
    .filter((c) => c.supplierId === 'sup-007' && c.status === 'Awaiting Confirmation')
    .map((c) => c.callOffNumber)
    .sort();

describe('seedUserTestSetup', () => {
  beforeEach(() => callOffStore.reset());

  it('starts with CO-2026-0003 awaiting and neither test record awaiting', () => {
    expect(awaiting()).toContain('CO-2026-0003');
    expect(awaiting()).not.toContain('CO-2026-0015');
    expect(awaiting()).not.toContain('CO-2026-0017');
  });

  it('S4.P1: proposes the delay on CO-2026-0017 and keeps its quantity and date', async () => {
    expect((await seedUserTestSetup()).refused).toEqual([]);
    expect(awaiting()).toEqual(['CO-2026-0003', 'CO-2026-0015', 'CO-2026-0017']);
    expect(row('co-0017').status).toBe('Awaiting Confirmation');
    expect(row('co-0017').quantity).toBe(4000);
    expect(row('co-0017').needDate).toBe('2026-09-16');
    expect(pendingDelay(row('co-0017'))).toMatchObject({ answer: null });
  });

  it('S8.P1: raises CO-2026-0015 to 8,000 and asks again', async () => {
    await seedUserTestSetup();
    expect(row('co-0015').status).toBe('Awaiting Confirmation');
    expect(row('co-0015').quantity).toBe(8000);
  });

  it('a second run changes nothing', async () => {
    await seedUserTestSetup();
    const before = JSON.stringify(callOffStore.all());
    expect((await seedUserTestSetup()).refused).toEqual([]);
    expect(JSON.stringify(callOffStore.all())).toBe(before);
  });
});
