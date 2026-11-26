const mongoose = require('mongoose');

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
    default: null
  },
  events: [
    {
      type: String
    }
  ]
});

module.exports = mongoose.model('GameHistory', gameHistorySchema);