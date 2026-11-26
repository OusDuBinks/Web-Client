const mongoose = require('mongoose');

// Schéma d'enregistrement d'une partie terminée
const gameHistorySchema = new mongoose.Schema({
  date: {
    type: Date,
    default: Date.now
  },
  duration: {
    type: Number,
    required: true
  },
  players: [
    {
      type: String,
      required: true
    }
  ],
  winner: {
    type: String,
    default: null // Null en cas d'égalité
  },
  events: [
    {
      type: String
    }
  ]
});

module.exports = mongoose.model('GameHistory', gameHistorySchema);