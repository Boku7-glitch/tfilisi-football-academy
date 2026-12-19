// The academy's details as a merchant. Bank of Georgia requires these to be clearly visible on the
// site (footer, terms, refund policy). Fill in legalName and idCode exactly as in the public registry
// (napr.gov.ge) before asking the bank to lift the test limit.

export const COMPANY = {
  brand: 'ტფილისის საფეხბურთო აკადემია',
  /** e.g. შპს „ტფილისი“ — as registered. Shown only once filled in. */
  legalName: '',
  /** საიდენტიფიკაციო კოდი (9 digits). Shown only once filled in. */
  idCode: '',
  address: 'თბილისი, უნივერსიტეტის ქ. #6',
  phone: '+995 568 93 94 53',
  phoneHref: 'tel:+995568939453',
  email: 'info@tfilisifa.ge',
} as const;

/** "შპს „…“ (ს/კ 123456789)" once filled in, otherwise the brand name. */
export function companyDisplayName(): string {
  const name = COMPANY.legalName || COMPANY.brand;
  return COMPANY.idCode ? `${name} (ს/კ ${COMPANY.idCode})` : name;
}
