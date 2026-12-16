import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export function assertJwtSecret() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters');
  }
}

function jwtSecret() {
  assertJwtSecret();
  return process.env.JWT_SECRET;
}

export function createAccessToken(userId) {
  return jwt.sign({ sub: userId.toString() }, jwtSecret(), { expiresIn: '7d' });
}

export async function authenticate(request, response, next) {
  const authorization = request.get('authorization');
  const token = authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : null;

  if (!token) {
    return response.status(401).json({ error: 'Authentication token is required' });
  }

  try {
    const payload = jwt.verify(token, jwtSecret());
    const user = await User.findById(payload.sub).select('_id name email role favouriteTeams');
    if (!user) {
      return response.status(401).json({ error: 'Account no longer exists' });
    }
    request.user = user;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return response.status(401).json({ error: 'Invalid or expired authentication token' });
    }
    return next(error);
  }
}

export function requireRole(...roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return response.status(403).json({ error: 'You do not have permission to perform this action' });
    }
    return next();
  };
}