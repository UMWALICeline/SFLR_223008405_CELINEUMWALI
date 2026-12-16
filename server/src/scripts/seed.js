import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDatabase } from '../config/db.js';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Season from '../models/Season.js';
import Team from '../models/Team.js';
import Match from '../models/Match.js';

async function seed() {
  await connectDatabase();
  await Promise.all([Match.deleteMany({}), Season.deleteMany({}), Team.deleteMany({}), User.deleteMany({})]);

  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'ChangeMe123!', 12);
  await User.create({
    name: process.env.ADMIN_NAME || 'League Administrator',
    email: (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase(),
    passwordHash,
    role: 'admin'
  });

  const teams = await Team.insertMany([
    { name: 'Northwood FC', shortName: 'NFC', logoUrl: '', homeVenue: 'Northwood Stadium' },
    { name: 'Riverside United', shortName: 'RIV', logoUrl: '', homeVenue: 'Riverside Park' },
    { name: 'Eastgate Athletic', shortName: 'EGA', logoUrl: '', homeVenue: 'Eastgate Arena' },
    { name: 'Westvale City', shortName: 'WVC', logoUrl: '', homeVenue: 'Westvale Ground' },
    { name: 'Southbank Rovers', shortName: 'SBR', logoUrl: '', homeVenue: 'Southbank Field' },
    { name: 'Hillcrest Wanderers', shortName: 'HCW', logoUrl: '', homeVenue: 'Hillcrest Stadium' },
    { name: 'Lakeside Town', shortName: 'LAT', logoUrl: '', homeVenue: 'Lakeview Park' },
    { name: 'Kingsford Albion', shortName: 'KGA', logoUrl: '', homeVenue: 'Kingsford Arena' }
  ]);

  const season = await Season.create({
    name: '2026/27 Premier Division',
    startDate: new Date('2026-08-08T12:00:00Z'),
    endDate: new Date('2027-05-16T12:00:00Z'),
    teams: teams.map((team) => team._id)
  });

  const now = new Date();
  const day = (offset) => new Date(now.getTime() + offset * 24 * 60 * 60 * 1000);
  await Match.insertMany([
    { season: season._id, homeTeam: teams[0]._id, awayTeam: teams[1]._id, kickoff: day(-21), venue: teams[0].homeVenue, homeScore: 3, awayScore: 1, status: 'played' },
    { season: season._id, homeTeam: teams[2]._id, awayTeam: teams[3]._id, kickoff: day(-14), venue: teams[2].homeVenue, homeScore: 1, awayScore: 1, status: 'played' },
    { season: season._id, homeTeam: teams[4]._id, awayTeam: teams[5]._id, kickoff: day(-7), venue: teams[4].homeVenue, homeScore: 0, awayScore: 2, status: 'played' },
    { season: season._id, homeTeam: teams[6]._id, awayTeam: teams[7]._id, kickoff: day(-3), venue: teams[6].homeVenue, homeScore: 2, awayScore: 2, status: 'played' },
    { season: season._id, homeTeam: teams[1]._id, awayTeam: teams[2]._id, kickoff: day(2), venue: teams[1].homeVenue, status: 'scheduled' },
    { season: season._id, homeTeam: teams[3]._id, awayTeam: teams[4]._id, kickoff: day(5), venue: teams[3].homeVenue, status: 'scheduled' },
    { season: season._id, homeTeam: teams[5]._id, awayTeam: teams[6]._id, kickoff: day(9), venue: teams[5].homeVenue, status: 'scheduled' },
    { season: season._id, homeTeam: teams[7]._id, awayTeam: teams[0]._id, kickoff: day(12), venue: teams[7].homeVenue, status: 'scheduled' }
  ]);

  console.log(`Seeded admin ${(process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase()}, 1 season, 8 teams and 8 matches`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('Seed failed:', error.message);
  await mongoose.disconnect();
  process.exit(1);
});
