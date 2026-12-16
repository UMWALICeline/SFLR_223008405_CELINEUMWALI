import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    season: { type: mongoose.Schema.Types.ObjectId, ref: 'Season', required: true },
    homeTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    awayTeam: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
    kickoff: { type: Date, required: true },
    venue: { type: String, required: true, trim: true, maxlength: 150 },
    homeScore: {
      type: Number,
      min: [0, 'Scores cannot be negative'],
      validate: { validator: Number.isInteger, message: 'Scores must be whole numbers' }
    },
    awayScore: {
      type: Number,
      min: [0, 'Scores cannot be negative'],
      validate: { validator: Number.isInteger, message: 'Scores must be whole numbers' }
    },
    status: { type: String, enum: ['scheduled', 'played', 'postponed'], default: 'scheduled', required: true }
  },
  { timestamps: true }
);

matchSchema.pre('validate', async function validateMatch() {
  if (this.homeTeam?.toString() === this.awayTeam?.toString()) {
    throw Object.assign(new Error('A team cannot play itself'), { status: 400 });
  }

  if (this.status === 'played' && (this.homeScore == null || this.awayScore == null)) {
    throw Object.assign(new Error('Both scores are required to mark a match as played'), { status: 400 });
  }

  if (this.status !== 'played') {
    this.homeScore = undefined;
    this.awayScore = undefined;
  }

  const conflictingMatch = await this.constructor.findOne({
    _id: { $ne: this._id },
    kickoff: this.kickoff,
    $or: [{ homeTeam: this.homeTeam }, { awayTeam: this.homeTeam }, { homeTeam: this.awayTeam }, { awayTeam: this.awayTeam }]
  }).select('_id');

  if (conflictingMatch) {
    throw Object.assign(new Error('A team already has a match at this kickoff time'), { status: 409 });
  }
});

matchSchema.index({ season: 1, kickoff: 1 });
matchSchema.index({ status: 1, kickoff: 1 });

export default mongoose.model('Match', matchSchema);
