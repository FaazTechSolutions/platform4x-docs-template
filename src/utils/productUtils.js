/**
 * Product metadata, short codes, and helpers for FaazTech Solutions products.
 * Supported Short Codes: HRM, CRM, MAINTENANCE, ERP, CX, E-INVOICE, PLATFORM4X
 */

export const FTS_PRODUCTS_LIST = [
  { code: 'PLATFORM4X', name: 'Platform4x', defaultDoc: '/docs/platform/core', color: '#db2777' },
];

export const VALID_PRODUCT_CODES = ['PLATFORM4X'];

/**
 * Infer product short code from a URL, document path or route
 */
export function getProductCodeFromPath(path = '') {
  if (!path) return 'PLATFORM4X';
  const p = path.toLowerCase();
  if (p.includes('/platform')) return 'PLATFORM4X';
  return 'PLATFORM4X';
}

/**
 * Extract or infer product short code from an issue object
 */
export function getProductCodeFromIssue(issue) {
  if (!issue) return 'CRM';

  // 1. Direct product property
  if (issue.product && typeof issue.product === 'string') {
    const clean = issue.product.trim().toUpperCase();
    if (VALID_PRODUCT_CODES.includes(clean)) return clean;
  }

  // 2. Check labels array
  if (Array.isArray(issue.labels)) {
    for (const label of issue.labels) {
      const name = typeof label === 'string' ? label : label?.name;
      if (!name) continue;
      const upper = name.trim().toUpperCase();
      if (VALID_PRODUCT_CODES.includes(upper)) {
        return upper;
      }
    }
  }

  // 3. Check pageUrl / documentPath
  const pageUrl = issue.pageUrl || issue.documentPath || '';
  if (pageUrl) {
    return getProductCodeFromPath(pageUrl);
  }

  // 4. Check title tags
  const title = issue.title || '';
  for (const code of VALID_PRODUCT_CODES) {
    if (new RegExp(`\\[${code}\\]|\\b${code}\\b`, 'i').test(title)) {
      return code;
    }
  }

  return 'HRM';
}
