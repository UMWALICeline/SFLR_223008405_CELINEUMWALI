import mongoose from 'mongoose';

const seasonSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    teams: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true }]
  },
  { timestamps: true }
);

seasonSchema.pre('validate', function validateDates() {
  if (this.endDate < this.startDate) {
    const error = new Error('Season end date cannot be before start date');
    error.status = 400;
    throw error;
  }
  this.teams = [...new Set(this.teams.map((teamId) => teamId.toString()))].map(
    (teamId) => new mongoose.Types.ObjectId(teamId)
  );
});

export default mongoose.model('Season', seasonSchema);
