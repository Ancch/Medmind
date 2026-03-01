// lib/auth.js
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'medimind-dev-2025';

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

function _stripToken(raw) {
  if (!raw) return null;
  let t = raw.trim();
  // If token is wrapped like "\"eyJ...\"" (stringified), trim quotes
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith('\'') && t.endsWith('\''))) {
    t = t.slice(1, -1).trim();
  }
  return t;
}

function getTokenFromRequest(request) {
  // Try Authorization header first (Bearer <token>)
  try {
    const auth = request.headers.get('authorization');
    if (auth) {
      const parts = auth.split(' ');
      const candidate = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
      return _stripToken(candidate);
    }
  } catch (e) {
    // header access may fail on some runtimes - fall through
  }

  // Fallback to cookie header (token=...)
  try {
    const cookie = request.headers.get('cookie');
    if (cookie) {
      const match = cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith('mm_token='));
      if (match) return _stripToken(match.split('=')[1] || null);
    }
  } catch (e) {}

  return null;
}

function requireAuth(request) {
  const token = getTokenFromRequest(request);
  if (!token) {
    const err = new Error('No token');
    err.status = 401;
    throw err;
  }

  try {
    return verifyToken(token);
  } catch (e) {
    // Normalize jsonwebtoken errors to include a status so callers can respond with 401
    const err = new Error(e.message || 'Invalid token');
    err.status = 401;
    throw err;
  }
}

module.exports = { signToken, verifyToken, getTokenFromRequest, requireAuth };
