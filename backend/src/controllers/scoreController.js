const Player = require('../models/Player');
const GameHistory = require('../models/GameHistory');

// Renvoie les meilleurs joueurs triés par victoires puis éliminations
exports.getTopScores = async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200);
    const players = await Player.find()
      .sort({ 'stats.wins': -1, 'stats.kills': -1, pseudo: 1 })
      .limit(limit)
      .lean();

    res.status(200).json(players);
  } catch (error) {
    console.error('Erreur GET /api/scores/top :', error.message);
    res.status(500).json({ message: 'Erreur lors de la récupération du classement.' });
  }
};

// Renvoie les dernières parties jouées de la plus récente à la plus ancienne
exports.getGameHistory = async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
    const history = await GameHistory.find()
      .sort({ date: -1 })
      .limit(limit)
      .lean();

    res.status(200).json(history);
  } catch (error) {
    console.error('Erreur GET /api/scores/history :', error.message);
    res.status(500).json({ message: 'Erreur lors de la récupération de l’historique.' });
  }
};