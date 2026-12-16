import { Router } from 'express';
import Match from '../models/Match.js';
import Season from '../models/Season.js';
import Team from '../models/Team.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { adminOnly, fail, pagination, paginationInfo, requireDate, requireObjectId, requireText } from '../utils/validation.js';

const router = Router();
const admin = adminOnly(authenticate, requireRole);

async function validateTeams(teamIds) {
  if (teamIds == null) return undefined;
  if (!Array.isArray(teamIds)) fail('teams must be an array of team IDs');
  const uniqueIds = [...new Set(teamIds.map((id) => requireObjectId(id, 'Team ID')))];
  const found = await Team.countDocuments({ _id: { $in: uniqueIds } });
  if (found !== uniqueIds.length) fail('One or more teams do not exist');
  return uniqueIds;
}

router.get('/', async (request, response) => {
  const { page, limit, skip } = pagination(request.query);
  const [seasons, total] = await Promise.all([
    Season.find().sort({ startDate: -1 }).skip(skip).limit(limit).populate('teams', 'name shortName logoUrl homeVenue'),
    Season.countDocuments()
  ]);
  response.json({ seasons, pagination: paginationInfo(page, limit, total) });
});

router.get('/:id', async (request, response) => {
  const id = requireObjectId(request.params.id, 'Season ID');
  const season = await Season.findById(id).populate('teams', 'name shortName logoUrl homeVenue');
  if (!season) fail('Season not found', 404);
  response.json({ season });
});

router.post('/', ...admin, async (request, response) => {
  const { name, startDate, endDate } = request.body || {};
  const teams = await validateTeams(request.body?.teams ?? []);
  const season = await Season.create({
    name: requireText(name, 'Season name', 100),
    startDate: requireDate(startDate, 'startDate'),
    endDate: requireDate(endDate, 'endDate'),
    teams
  });
  response.status(201).json({ season });
});

router.put('/:id', ...admin, async (request, response) => {
  const id = requireObjectId(request.params.id, 'Season ID');
  const season = await Season.findById(id);
  if (!season) fail('Season not found', 404);
  const body = request.body || {};
  if (body.name !== undefined) season.name = requireText(body.name, 'Season name', 100);
  if (body.startDate !== undefined) season.startDate = requireDate(body.startDate, 'startDate');
  if (body.endDate !== undefined) season.endDate = requireDate(body.endDate, 'endDate');
  if (body.teams !== undefined) season.teams = await validateTeams(body.teams);
  await season.save();
  response.json({ season });
});

router.delete('/:id', ...admin, async (request, response) => {
  const id = requireObjectId(request.params.id, 'Season ID');
  const season = await Season.findById(id);
  if (!season) fail('Season not found', 404);
  if (await Match.exists({ season: id })) {
    fail('Delete this season’s matches before deleting the season', 409);
  }
  await season.deleteOne();
  response.json({ message: 'Season deleted' });
});

export default router;