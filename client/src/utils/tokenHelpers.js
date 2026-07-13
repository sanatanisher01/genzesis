/**
 * Token helpers for Genzis Certificate Engine
 * Defines the supported template tokens and replacement logic.
 */

export const TOKENS = [
  '{{name}}',
  '{{track}}',
  '{{duration}}',
  '{{date}}',
  '{{certificate_id}}',
];

/**
 * Replace all tokens in a template string with actual participant values.
 *
 * @param {string} template - String containing {{token}} placeholders
 * @param {Object} data - Map of token keys to replacement values
 *   Expected keys: name, track, duration, date, certificate_id
 * @returns {string} - Template with all tokens replaced
 */
export function replaceTokens(template, data) {
  if (!template || typeof template !== 'string') return '';

  return template
    .replace(/\{\{name\}\}/g, data.name ?? '')
    .replace(/\{\{track\}\}/g, data.track ?? '')
    .replace(/\{\{duration\}\}/g, data.duration ?? '')
    .replace(/\{\{date\}\}/g, data.date ?? '')
    .replace(/\{\{certificate_id\}\}/g, data.certificate_id ?? '');
}

/**
 * Extract the token key from a token string.
 * e.g. '{{name}}' → 'name'
 *
 * @param {string} tokenString
 * @returns {string}
 */
export function tokenKey(tokenString) {
  return tokenString.replace(/^\{\{/, '').replace(/\}\}$/, '');
}

/**
 * Check whether a string contains any token placeholders.
 *
 * @param {string} str
 * @returns {boolean}
 */
export function hasTokens(str) {
  return /\{\{[^}]+\}\}/.test(str);
}

/**
 * Return a human-readable label for a token.
 *
 * @param {string} tokenString
 * @returns {string}
 */
export function tokenLabel(tokenString) {
  const labels = {
    '{{name}}': 'Participant Name',
    '{{track}}': 'Track / Programme',
    '{{duration}}': 'Duration',
    '{{date}}': 'Issue Date',
    '{{certificate_id}}': 'Certificate ID',
  };
  return labels[tokenString] ?? tokenString;
}
