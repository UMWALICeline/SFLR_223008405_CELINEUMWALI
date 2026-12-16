import { Router } from 'express';
import Match from '../models/Match.js';
import Season from '../models/Season.js';
import Team from '../models/Team.js';
import User from '../models/User.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { adminOnly, fail, pagination, paginationInfo, requireObjectId, requireOptionalUrl, requireText } from '../utils/validation.js';

const router = Router();
const admin = adminOnly(authenticate, requireRole);

router.get('/', async (request, response) => {
  const { page, limit, skip } = pagination(request.query);
  const [teams, total] = await Promise.all([
    Team.find().sort({ name: 1 }).skip(skip).limit(limit),
    Team.countDocuments()
  ]);
  response.json({ teams, pagination: paginationInfo(page, limit, total) });
});

router.get('/:id', async (request, response) => {
  const id = requireObjectId(request.params.id, 'Team ID');
  const team = await Team.findById(id);
  if (!team) fail('Team not found', 404);
  const matches = await Match.find({ $or: [{ homeTeam: id }, { awayTeam: id }] })
    .sort({ kickoff: -1 })
    .limit(10)
    .populate('homeTeam awayTeam', 'name shortName logoUrl')
    .populate('season', 'name');
  response.json({ team, matches });
});

router.post('/', ...admin, async (request, response) => {
  const body = request.body || {};
  const team = await Team.create({
    name: requireText(body.name, 'Team name', 100),
    shortName: requireText(body.shortName, 'Team short name', 10),
    logoUrl: requireOptionalUrl(body.logoUrl, 'logoUrl'),
    homeVenue: requireText(body.homeVenue, 'Home venue', 150)
  });
  response.status(201).json({ team });
});

router.put('/:id', ...admin, async (request, response) => {
  const id = requireObjectId(request.params.id, 'Team ID');
  const team = await Team.findById(id);
  if (!team) fail('Team not found', 404);
  const body = request.body || {};
  if (body.name !== undefined) team.name = requireText(body.name, 'Team name', 100);
  if (body.shortName !== undefined) team.shortName = requireText(body.shortName, 'Team short name', 10);
  if (body.logoUrl !== undefined) team.logoUrl = requireOptionalUrl(body.logoUrl, 'logoUrl');
  if (body.homeVenue !== undefined) team.homeVenue = requireText(body.homeVenue, 'Home venue', 150);
  await team.save();
  response.json({ team });
});

router.delete('/:id', ...admin, async (request, response) => {
  const id = requireObjectId(request.params.id, 'Team ID');
  const team = await Team.findById(id);
  if (!team) fail('Team not found', 404);
  if (await Match.exists({ $or: [{ homeTeam: id }, { awayTeam: id }] })) {
    fail('A team with scheduled or recorded matches cannot be deleted', 409);
  }
  await Season.updateMany({ teams: id }, { $pull: { teams: id } });
  await User.updateMany({ favouriteTeams: id }, { $pull: { favouriteTeams: id } });
  await Team.findOneAndDelete({ _id: id });
  response.json({ message: 'Team deleted' });
});

export default router;