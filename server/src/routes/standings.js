import { Router } from 'express';
import Match from '../models/Match.js';
import Season from '../models/Season.js';
import { fail, pagination, paginationInfo, requireObjectId } from '../utils/validation.js';

const router = Router();

router.get('/', async (request, response) => {
  const { page, limit, skip } = pagination(request.query);
  let season;
  if (request.query.season) {
    const seasonId = requireObjectId(request.query.season, 'Season ID');
    season = await Season.findById(seasonId).populate('teams', 'name shortName logoUrl homeVenue');
  } else {
    season = await Season.findOne().sort({ startDate: -1 }).populate('teams', 'name shortName logoUrl homeVenue');
  }
  if (!season) fail('Season not found', 404);

  const matches = await Match.find({ season: season._id, status: 'played' })
    .sort({ kickoff: -1 })
    .select('homeTeam awayTeam homeScore awayScore kickoff');
  const table = new Map(season.teams.map((team) => [team._id.toString(), {
    team,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
    form: []
  }]));

  for (const match of matches) {
    const home = table.get(match.homeTeam.toString());
    const away = table.get(match.awayTeam.toString());
    if (!home || !away) continue;

    home.played += 1;
    away.played += 1;
    home.goalsFor += match.homeScore;
    home.goalsAgainst += match.awayScore;
    away.goalsFor += match.awayScore;
    away.goalsAgainst += match.homeScore;

    if (match.homeScore > match.awayScore) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
      home.form.push('W');
      away.form.push('L');
    } else if (match.homeScore < match.awayScore) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
      home.form.push('L');
      away.form.push('W');
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
      home.form.push('D');
      away.form.push('D');
    }
  }

  const sortedStandings = [...table.values()].map((row) => ({
    ...row,
    goalDifference: row.goalsFor - row.goalsAgainst,
    form: row.form.slice(0, 5)
  })).sort((left, right) =>
    right.points - left.points ||
    right.goalDifference - left.goalDifference ||
    right.goalsFor - left.goalsFor ||
    left.team.name.localeCompare(right.team.name)
  );
  const total = sortedStandings.length;
  const standings = sortedStandings.slice(skip, skip + limit).map((row, index) => ({ position: skip + index + 1, ...row }));

  response.json({ season: { id: season._id, name: season.name }, standings, pagination: paginationInfo(page, limit, total) });
});

export default router;