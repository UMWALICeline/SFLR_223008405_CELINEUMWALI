import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address']
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'fan'], default: 'fan', required: true },
    favouriteTeams: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Team' }]
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
