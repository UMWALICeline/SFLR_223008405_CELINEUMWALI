import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Team from '../models/Team.js';
import { authenticate, createAccessToken } from '../middleware/auth.js';
import { fail, requireObjectId } from '../utils/validation.js';

const router = Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const bcryptMaxBytes = 72;

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    favouriteTeams: user.favouriteTeams
  };
}

router.post('/register', async (request, response, next) => {
  const body = request.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return response.status(400).json({ error: 'A JSON object is required' });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!name || name.length > 100) {
    return response.status(400).json({ error: 'Name is required and must be 100 characters or fewer' });
  }
  if (!emailPattern.test(email)) {
    return response.status(400).json({ error: 'Enter a valid email address' });
  }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > bcryptMaxBytes) {
    return response.status(400).json({ error: 'Password must be at least 8 characters and no more than 72 UTF-8 bytes' });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash, role: 'fan' });
    return response.status(201).json({ token: createAccessToken(user._id), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({ error: 'An account with this email already exists' });
    }
    return next(error);
  }
});

router.post('/login', async (request, response, next) => {
  const body = request.body;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!emailPattern.test(email) || !password) {
    return response.status(400).json({ error: 'A valid email and password are required' });
  }

  try {
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return response.status(401).json({ error: 'Email or password is incorrect' });
    }
    return response.json({ token: createAccessToken(user._id), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', authenticate, (request, response) => {
  response.json({ user: publicUser(request.user) });
});

router.put('/me/favourites', authenticate, async (request, response, next) => {
  try {
    const teamIds = request.body?.teamIds;
    if (!Array.isArray(teamIds)) fail('teamIds must be an array of team IDs');
    const uniqueIds = [...new Set(teamIds.map((id) => requireObjectId(id, 'Team ID')))];
    const found = await Team.countDocuments({ _id: { $in: uniqueIds } });
    if (found !== uniqueIds.length) fail('One or more teams do not exist', 404);
    request.user.favouriteTeams = uniqueIds;
    await request.user.save();
    return response.json({ favouriteTeams: uniqueIds });
  } catch (error) {
    return next(error);
  }
});

export default router;