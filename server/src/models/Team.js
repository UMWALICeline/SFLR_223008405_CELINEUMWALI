import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    shortName: { type: String, required: true, trim: true, maxlength: 10 },
    logoUrl: { type: String, trim: true, default: '' },
    homeVenue: { type: String, required: true, trim: true, maxlength: 150 }
  },
  { timestamps: true }
);

teamSchema.pre('findOneAndDelete', async function guardMatches() {
  const Match = mongoose.model('Match');
  const teamId = this.getQuery()._id;
  const match = await Match.findOne({ $or: [{ homeTeam: teamId }, { awayTeam: teamId }] }).select('_id');
  if (match) {
    const error = new Error('A team with scheduled or recorded matches cannot be deleted');
    error.status = 409;
    throw error;
  }
});

export default mongoose.model('Team', teamSchema);
