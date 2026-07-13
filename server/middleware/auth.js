/**
 * Auth middleware — validates Bearer token against ADMIN_TOKENS env var.
 * Supports up to 5 tokens (comma-separated in env).
 */

const MAX_TOKENS = 5;

function getValidTokens() {
  const raw = process.env.ADMIN_TOKENS || '';
  const tokens = raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, MAX_TOKENS);
  return new Set(tokens);
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function authMiddleware(req, res, next) {
  // Accept token from Authorization header OR ?token= query param (needed for SSE/EventSource)
  const authHeader = req.headers['authorization'] || '';
  const queryToken = req.query.token || '';

  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (queryToken) {
    token = queryToken.trim();
  }

  if (!token) {
    return res.status(401).json({
      error: 'Unauthorized: missing or malformed Authorization header',
    });
  }

  const validTokens = getValidTokens();

  if (validTokens.size === 0) {
    // No tokens configured — allow in development
    if (process.env.NODE_ENV !== 'production') {
      return next();
    }
    return res.status(503).json({ error: 'Server misconfigured: no admin tokens set' });
  }

  if (!validTokens.has(token)) {
    return res.status(401).json({ error: 'Unauthorized: invalid token' });
  }

  next();
}

module.exports = authMiddleware;
