// The generator behind `utAccountData.js`, on invented rows only.
import { describe, expect, it } from 'vitest';
import { accountsOf, newPassword, readCsv, sealAccounts } from '../../scripts/ut-accounts.mjs';
import { newSalt } from './utAccountCrypto';
import { unlockUtAccount } from './utAccount';

const HEADER =
  'supplier_code,supplier_name,sample_code_replaced,material_number,supplier_material_name_PO_text,pti_description,mpn';
const CSV = [
  HEADER,
  '1,INVENTED ONE,PK-A,900,"Name, with ""quotes"" α",SECRET NAME,A-900',
  '1,INVENTED ONE,PK-B,901,Plain name,HIDDEN,A-901',
  '2,FICTION TWO,PK-A,910,Another,HIDDEN,A-910',
  '2,FICTION TWO,PK-B,911,More,HIDDEN,A-911'
].join('\r\n');

describe('scripts/ut-accounts.mjs', () => {
  it('seals each supplier under its own login, without the PTI description', async () => {
    const accounts = accountsOf(readCsv(`\uFEFF${CSV}\r\n`));
    expect(accounts.map((a) => a.username)).toEqual(['invented', 'fiction']);
    const passwords = new Map(accounts.map((a) => [a.code, newPassword()]));
    const salt = newSalt();
    const sealed = { salt, entries: await sealAccounts(accounts, passwords, salt, 10) };
    const mine = await unlockUtAccount('invented', String(passwords.get('1')), sealed, 10);
    expect(mine?.supplierName).toBe('INVENTED ONE');
    expect(mine?.materials['PK-A']).toEqual({ code: '900', name: 'Name, with "quotes" α' });
    expect(JSON.stringify(mine)).not.toContain('SECRET NAME');
    expect(await unlockUtAccount('fiction', String(passwords.get('1')), sealed, 10)).toBeNull();
  });

  it('refuses a mapping with a repeated or a missing material', () => {
    expect(() => accountsOf(readCsv(CSV.replace('911', '910')))).toThrow('used twice');
    expect(() => accountsOf(readCsv(CSV.split('\r\n').slice(0, -1).join('\n')))).toThrow('needed');
  });

  it('makes 100-bit passwords without look-alike letters', () => {
    const made = Array.from({ length: 50 }, newPassword);
    expect(new Set(made).size).toBe(50);
    for (const p of made) expect(p).toMatch(/^([2-9A-HJ-NP-Z]{5}-){3}[2-9A-HJ-NP-Z]{5}$/);
  });
});
