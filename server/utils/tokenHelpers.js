/**
 * Token helpers — server-side (CommonJS mirror of client utils/tokenHelpers.js).
 */

const TOKENS = [
  '{{name}}',
  '{{track}}',
  '{{duration}}',
  '{{date}}',
  '{{certificate_id}}',
];

/**
 * Replace all tokens in a template string with actual participant values.
 *
 * @param {string} template
 * @param {Object} data - { name, track, duration, date, certificate_id }
 * @returns {string}
 */
function replaceTokens(template, data) {
  if (!template || typeof template !== 'string') return '';
  return template
    .replace(/\{\{name\}\}/g, data.name ?? '')
    .replace(/\{\{track\}\}/g, data.track ?? '')
    .replace(/\{\{duration\}\}/g, data.duration ?? '')
    .replace(/\{\{date\}\}/g, data.date ?? '')
    .replace(/\{\{certificate_id\}\}/g, data.certificate_id ?? '');
}

module.exports = { TOKENS, replaceTokens };
