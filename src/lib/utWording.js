// User test with a supplier account: the sample records are packaging, the
// supplier's materials are raw materials. These portal labels name the material
// group or type, so they are reworded for the page load. See `utAccount.js`.

/** @type {Readonly<Record<'en' | 'id', Readonly<Record<string, string>>>>} */
export const UT_WORDING = {
  en: {
    'inv.group.MG-20': 'Raw material group 1',
    'inv.group.MG-21': 'Raw material group 2',
    'inv.type.VERP': 'Raw material',
    'inv.sup.filter.packaging': 'Raw material category',
    'fc.stream.packaging': 'Raw material'
  },
  id: {
    'inv.group.MG-20': 'Kelompok bahan baku 1',
    'inv.group.MG-21': 'Kelompok bahan baku 2',
    'inv.type.VERP': 'Bahan baku',
    'inv.sup.filter.packaging': 'Kategori bahan baku',
    'fc.stream.packaging': 'Bahan baku'
  }
};

/** @param {import('i18next').i18n} i18n */
export function applyUtWording(i18n) {
  for (const [language, words] of Object.entries(UT_WORDING))
    i18n.addResourceBundle(language, 'translation', words, false, true);
}
