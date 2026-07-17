/**
 * bankMeta.js
 * Maps bank_code → { color, textColor } for visual identity in bank pickers.
 * Colors are inspired by each bank's real brand palette.
 */
export const BANK_META = {
  bank_bca:                   { color: '#0066AE', textColor: '#fff' },
  bank_mandiri:               { color: '#003d79', textColor: '#fff' },
  bank_bri:                   { color: '#00529B', textColor: '#fff' },
  bank_bni:                   { color: '#f77f00', textColor: '#fff' },
  bank_bsm:                   { color: '#00833e', textColor: '#fff' },
  bank_btn:                   { color: '#003087', textColor: '#fff' },
  bank_kesejahteraan_ekonomi: { color: '#2DB34A', textColor: '#fff' },
  bank_danamon:               { color: '#EF3340', textColor: '#fff' },
  bank_cimb:                  { color: '#B40915', textColor: '#fff' },
  bank_permata:               { color: '#0055a5', textColor: '#fff' },
  bank_jago:                  { color: '#3E8EDE', textColor: '#fff' },
  bank_aladin:                { color: '#00B5AD', textColor: '#fff' },
  bank_btpn:                  { color: '#C8102E', textColor: '#fff' },
  bank_raya:                  { color: '#5D2E8C', textColor: '#fff' },
  bank_neo_commerce:          { color: '#01C0B3', textColor: '#fff' },
  bank_dki:                   { color: '#003580', textColor: '#fff' },
  bank_bjb:                   { color: '#005BAC', textColor: '#fff' },
  bank_megasyariah:           { color: '#D4001A', textColor: '#fff' },
  bank_muamalat:              { color: '#006837', textColor: '#fff' },
  bank_mega:                  { color: '#D4001A', textColor: '#fff' },
  bank_ocbc:                  { color: '#E00000', textColor: '#fff' },
  bank_hsbc:                  { color: '#DB0011', textColor: '#fff' },
  bank_citibank:              { color: '#003087', textColor: '#fff' },
  bank_uob:                   { color: '#003087', textColor: '#fff' },
};

/**
 * Get bank meta for a given bank_code.
 * Returns a default neutral style if unknown.
 */
export function getBankMeta(bankCode) {
  return BANK_META[bankCode] ?? { color: '#64748b', textColor: '#fff' };
}
