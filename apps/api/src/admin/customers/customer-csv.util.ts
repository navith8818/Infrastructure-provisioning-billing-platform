// apps/api/src/admin/customers/customer-csv.util.ts

/**
 * Strict allowlist of customer fields permitted in CSV exports.
 * Never add password hashes, refresh tokens, MFA secrets, payment tokens,
 * or internal staff notes to this interface.
 */
export interface CustomerCsvRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  status: string;
  emailVerified: boolean;
  registeredAt: string;
  companyName: string | null;
  billingCity: string | null;
  billingCountry: string | null;
}

const CSV_HEADERS = [
  'Customer ID',
  'First Name',
  'Last Name',
  'Email',
  'Phone',
  'Account Status',
  'Email Verified',
  'Registration Date',
  'Company Name',
  'Billing City',
  'Billing Country',
] as const;

// Characters that spreadsheet software (Excel / Google Sheets) can execute as formulas
const FORMULA_TRIGGER_REGEX = /^[=+\-@\t\r]/;

/**
 * Neutralizes CSV formula injection (OWASP) and applies RFC 4180 quoting.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let str = String(value);

  // Neutralize formula injection even if preceded by leading whitespace
  const trimmedStart = str.trimStart();
  if (
    FORMULA_TRIGGER_REGEX.test(str) ||
    FORMULA_TRIGGER_REGEX.test(trimmedStart)
  ) {
    str = `'${str}`;
  }

  // Escape double quotes and wrap every cell in quotes
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCustomersCsv(rows: CustomerCsvRow[]): string {
  const headerLine = CSV_HEADERS.map((h) => escapeCsvCell(h)).join(',');
  const dataLines = rows.map((row) =>
    [
      row.id,
      row.firstName,
      row.lastName,
      row.email,
      row.phone ?? '',
      row.status,
      row.emailVerified ? 'Yes' : 'No',
      row.registeredAt,
      row.companyName ?? '',
      row.billingCity ?? '',
      row.billingCountry ?? '',
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(','),
  );

  return [headerLine, ...dataLines].join('\r\n');
}