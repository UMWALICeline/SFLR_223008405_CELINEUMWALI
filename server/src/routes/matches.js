import { Router } from 'express';
import Match from '../models/Match.js';
import Season from '../models/Season.js';
import Team from '../models/Team.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { adminOnly, dateRange, fail, pagination, paginationInfo, requireDate, requireObjectId, requireText } from '../utils/validation.js';

const router = Router();
const admin = adminOnly(authenticate, requireRole);
const matchFields = 'season homeTeam awayTeam kickoff venue homeScore awayScore status';
const population = [
  { path: 'season', select: 'name startDate endDate' },
  { path: 'homeTeam awayTeam', select: 'name shortName logoUrl homeVenue' }
];

function parseScore(score, label) {
  if (!Number.isInteger(score) || score < 0) fail(`${label} must be a whole number of 0 or more`);
  return score;
}

async function validateMatchTeams(seasonId, homeTeamId, awayTeamId) {
  if (homeTeamId === awayTeamId) fail('A team cannot play itself');
  const [season, teams] = await Promise.all([
    Season.findById(seasonId).select('teams'),
    Team.countDocuments({ _id: { $in: [homeTeamId, awayTeamId] } })
  ]);
  if (!season) fail('Season not found', 404);
  if (teams !== 2) fail('One or both teams do not exist', 404);
  if (!season.teams.some((teamId) => teamId.toString() === homeTeamId) ||
      !season.teams.some((teamId) => teamId.toString() === awayTeamId)) {
    fail('Both teams must belong to the selected season');
  }
}

function applyMatchInput(match, body, creating = false) {
  if (creating || body.season !== undefined) match.season = requireObjectId(body.season, 'Season ID');
  if (creating || body.homeTeam !== undefined) match.homeTeam = requireObjectId(body.homeTeam, 'Home team ID');
  if (creating || body.awayTeam !== undefined) match.awayTeam = requireObjectId(body.awayTeam, 'Away team ID');
  if (creating || body.kickoff !== undefined) match.kickoff = requireDate(body.kickoff, 'kickoff');
  if (creating || body.venue !== undefined) match.venue = requireText(body.venue, 'Venue', 150);
  if (body.status !== undefined) match.status = body.status;
  if (body.homeScore !== undefined) match.homeScore = parseScore(body.homeScore, 'homeScore');
  if (body.awayScore !== undefined) match.awayScore = parseScore(body.awayScore, 'awayScore');
  if (creating && body.status === undefined) match.status = 'scheduled';
}

router.get('/', async (request, response) => {
  const filter = {};
  for (const field of ['season', 'team']) {
    if (request.query[field]) requireObjectId(request.query[field], `${field} ID`);
  }
  if (request.query.season) filter.season = request.query.season;
  if (request.query.team) filter.$or = [{ homeTeam: request.query.team }, { awayTeam: request.query.team }];
  if (request.query.status) {
    const statuses = [...new Set(request.query.status.split(','))];
    if (!statuses.length || statuses.some((status) => !['scheduled', 'played', 'postponed'].includes(status))) {
      fail('status must contain scheduled, played, or postponed');
    }
    filter.status = statuses.length === 1 ? statuses[0] : { $in: statuses };
  }
  const range = dateRange(request.query);
  if (Object.keys(range).length) filter.kickoff = range;
  const { page, limit, skip } = pagination(request.query);
  const [matches, total] = await Promise.all([
    Match.find(filter).select(matchFields).sort({ kickoff: 1 }).skip(skip).limit(limit).populate(population),
    Match.countDocuments(filter)
  ]);
  response.json({ matches, pagination: paginationInfo(page, limit, total) });
});

router.get('/:id', async (request, response) => {
  const id = requireObjectId(request.params.id, 'Match ID');
  const match = await Match.findById(id).select(matchFields).populate(population);
  if (!match) fail('Match not found', 404);
  response.json({ match });
});

router.post('/', ...admin, async (request, response) => {
  const body = request.body || {};
  const match = new Match();
  applyMatchInput(match, body, true);
  await validateMatchTeams(match.season.toString(), match.homeTeam.toString(), match.awayTeam.toString());
  await match.save();
  await match.populate(population);
  response.status(201).json({ match });
});

router.put('/:id', ...admin, async (request, response) => {
  const id = requireObjectId(request.params.id, 'Match ID');
  const match = await Match.findById(id);
  if (!match) fail('Match not found', 404);
  applyMatchInput(match, request.body || {});
  await validateMatchTeams(match.season.toString(), match.homeTeam.toString(), match.awayTeam.toString());
  await match.save();
  await match.populate(population);
  response.json({ match });
});

router.delete('/:id', ...admin, async (request, response) => {
  const id = requireObjectId(request.params.id, 'Match ID');
  const match = await Match.findByIdAndDelete(id);
  if (!match) fail('Match not found', 404);
  response.json({ message: 'Match deleted' });
});

export default router;