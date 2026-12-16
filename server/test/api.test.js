import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/server.js';
import { createAccessToken } from '../src/middleware/auth.js';
import Match from '../src/models/Match.js';
import Season from '../src/models/Season.js';
import Team from '../src/models/Team.js';
import User from '../src/models/User.js';

const testUri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/sports_league_test';
const databaseName = new URL(testUri).pathname.replace(/^\//, '').split('?')[0];
if (!databaseName.toLowerCase().includes('test')) {
  throw new Error('TEST_MONGODB_URI must use a database name containing "test"');
}

let adminToken;
let fanToken;
let homeTeam;
let awayTeam;
let season;

before(async () => {
  process.env.JWT_SECRET ||= 'test-secret-with-more-than-thirty-two-characters';
  await mongoose.connect(testUri);
});

beforeEach(async () => {
  await Promise.all([Match.deleteMany({}), Season.deleteMany({}), Team.deleteMany({}), User.deleteMany({})]);
  const [admin, fan] = await User.create([
    { name: 'Test Admin', email: 'admin@test.example', passwordHash: 'not-used', role: 'admin' },
    { name: 'Test Fan', email: 'fan@test.example', passwordHash: 'not-used', role: 'fan' }
  ]);
  adminToken = createAccessToken(admin._id);
  fanToken = createAccessToken(fan._id);
  [homeTeam, awayTeam] = await Team.create([
    { name: 'Alpha FC', shortName: 'ALP', homeVenue: 'Alpha Ground' },
    { name: 'Bravo FC', shortName: 'BRV', homeVenue: 'Bravo Ground' }
  ]);
  season = await Season.create({
    name: 'Test League',
    startDate: new Date('2026-08-01T00:00:00Z'),
    endDate: new Date('2027-05-01T00:00:00Z'),
    teams: [homeTeam._id, awayTeam._id]
  });
});

after(async () => {
  await mongoose.disconnect();
});

test('admin can create a season', async () => {
  const response = await request(app)
    .post('/api/seasons')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Cup Season', startDate: '2026-08-01', endDate: '2027-05-01', teams: [homeTeam._id.toString()] });

  assert.equal(response.status, 201);
  assert.equal(response.body.season.name, 'Cup Season');
});

test('admin can enter a result and receives the updated match', async () => {
  const match = await Match.create({
    season: season._id,
    homeTeam: homeTeam._id,
    awayTeam: awayTeam._id,
    kickoff: new Date('2027-01-01T15:00:00.000Z'),
    venue: 'Alpha Ground',
    status: 'scheduled'
  });
  const method = 'PUT';
  const url = `/api/matches/${match._id}`;
  const response = await request(app)
    [method.toLowerCase()](url)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'played', homeScore: 2, awayScore: 1 });

  assert.equal(response.status, 200);
  assert.equal(response.body.match.status, 'played');
  assert.equal(response.body.match.homeScore, 2);
  assert.equal(response.body.match.awayScore, 1);
});

test('API rejects a team playing itself with a clear 400 response', async () => {
  const response = await request(app)
    .post('/api/matches')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      season: season._id.toString(),
      homeTeam: homeTeam._id.toString(),
      awayTeam: homeTeam._id.toString(),
      kickoff: '2027-01-01T15:00:00.000Z',
      venue: 'Alpha Ground'
    });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body, { error: 'A team cannot play itself' });
});

test('fan role cannot create a team', async () => {
  const response = await request(app)
    .post('/api/teams')
    .set('Authorization', `Bearer ${fanToken}`)
    .send({ name: 'Denied FC', shortName: 'DEN', homeVenue: 'Denied Ground' });

  assert.equal(response.status, 403);
  assert.equal(response.body.error, 'You do not have permission to perform this action');
});

test('unauthenticated requests cannot create a team', async () => {
  const response = await request(app)
    .post('/api/teams')
    .send({ name: 'No Token FC', shortName: 'NTF', homeVenue: 'No Token Ground' });

  assert.equal(response.status, 401);
  assert.equal(response.body.error, 'Authentication token is required');
});

test('team collection supports bounded pagination metadata', async () => {
  const response = await request(app).get('/api/teams?page=2&limit=1');

  assert.equal(response.status, 200);
  assert.equal(response.body.teams.length, 1);
  assert.deepEqual(response.body.pagination, { page: 2, limit: 1, total: 2, totalPages: 2 });
});