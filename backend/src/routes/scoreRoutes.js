const express = require('express');
const router = express.Router();
const scoreController = require('../controllers/scoreController');

// Routes publiques pour le tableau des scores
router.get('/top', scoreController.getTopScores);
router.get('/history', scoreController.getGameHistory);

module.exports = router;