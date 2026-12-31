// An invented user-test account for specs: one made-up material per sample code
// the real accounts replace. Never put a real supplier or material name here.

export const SAMPLE_CODES = Object.freeze([
  'PK-PETB-8801',
  'PK-PETB-8802',
  '2000028400',
  'PK-PETB-8810',
  'PK-CAPF-8820',
  'PK-CART-9910',
  'PK-CART-9901',
  'PK-PETB-8803',
  'PK-PETB-8804',
  'PK-PETB-8825',
  'PK-ALCP-2441',
  'PK-ALCP-2450',
  'AI-NIAC-6601',
  'AI-NIAC-6612',
  'AI-HYALU-6615',
  'FR-ROUD-4470'
]);

/** @type {import('@lib/utAccount').UtAccount} */
export const INVENTED_ACCOUNT = Object.freeze({
  id: 'test0001',
  supplierName: 'INVENTED CHEMICALS',
  materials: Object.fromEntries(
    SAMPLE_CODES.map((sample, i) => [
      sample,
      { code: `19999000${10 + i}`, name: `Inventol ${100 + i} ex. Nowhere (α)` }
    ])
  )
});
