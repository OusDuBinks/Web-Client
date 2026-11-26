const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema(
  {
    pseudo: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    stats: {
      wins: { type: Number, default: 0 },
      gamesPlayed: { type: Number, default: 0 },
      kills: { type: Number, default: 0 },
      bombsPlaced: { type: Number, default: 0 }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Player', playerSchema);