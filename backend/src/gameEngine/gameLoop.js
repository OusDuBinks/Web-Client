const Player = require('../models/Player');
const GameHistory = require('../models/GameHistory');

const TICK_RATE = 30;

async function persistGameResults(gameInstance, durationSeconds) {
  if (gameInstance.isSaved) return;
  gameInstance.isSaved = true;

  const allPlayers = Object.values(gameInstance.state.players);
  if (allPlayers.length === 0) return;

  const survivors = allPlayers.filter((p) => p.isAlive);
  const winnerPseudo = survivors.length === 1 ? survivors[0].pseudo : null;

  gameInstance.events.push(
    winnerPseudo ? `Victoire de ${winnerPseudo}` : 'Fin de partie sans vainqueur (égalité)'
  );

  try {
    await GameHistory.create({
      date: new Date(),
      duration: durationSeconds,
      players: allPlayers.map((p) => p.pseudo),
      winner: winnerPseudo,
      events: gameInstance.events
    });

    await Promise.all(
      allPlayers.map((p) =>
        Player.findOneAndUpdate(
          { pseudo: p.pseudo },
          {
            $inc: {
              'stats.wins': winnerPseudo === p.pseudo ? 1 : 0,
              'stats.gamesPlayed': 1,
              'stats.kills': p.kills || 0,
              'stats.bombsPlaced': p.bombsPlaced || 0
            }
          },
          { upsert: true, new: true }
        )
      )
    );

    console.log(`💾 Résultats enregistrés dans MongoDB pour la room ${gameInstance.roomId}`);
  } catch (error) {
    console.error('❌ Erreur lors de la sauvegarde MongoDB :', error.message);
  }
}

function startGameLoop(io, gameInstance) {
  console.log(`⏱️ Boucle de jeu démarrée pour la room ${gameInstance.roomId}`);
  gameInstance.state.status = 'PLAYING';
  gameInstance.events.push('Début de la partie');

  let frameCount = 0;
  const startedAt = Date.now();
  const initialPlayerCount = Object.keys(gameInstance.state.players).length;

  const intervalId = setInterval(() => {
    frameCount++;
    const now = Date.now();
    const state = gameInstance.state;

    // 1. CHRONOMÈTRE
    if (frameCount % TICK_RATE === 0 && state.timer > 0) {
      state.timer -= 1;
      if (state.timer === 0) {
        gameInstance.events.push('Temps écoulé');
        state.status = 'ENDED';
      }
    }

    // 2. BOMBES & EXPLOSIONS
    for (let i = state.bombs.length - 1; i >= 0; i--) {
      const bomb = state.bombs[i];
      if (now >= bomb.explodeAt) {
        state.bombs.splice(i, 1);
        gameInstance.processExplosion(bomb, now);
      }
    }

    // 3. NETTOYAGE DES FLAMMES
    for (let i = state.explosions.length - 1; i >= 0; i--) {
      if (now >= state.explosions[i].disappearsAt) {
        state.explosions.splice(i, 1);
      }
    }

    // 4. CONDITION DE VICTOIRE
    const alivePlayers = Object.values(state.players).filter((p) => p.isAlive);
    if ((initialPlayerCount >= 2 && alivePlayers.length <= 1) || (initialPlayerCount === 1 && alivePlayers.length === 0)) {
      state.status = 'ENDED';
    }

    // 5. DIFFUSION AU FRONTEND
    io.to(gameInstance.roomId).emit('gameStateUpdate', state);

    // 6. FIN DE PARTIE & PERSISTANCE MONGODB (DB-05)
    if (state.status === 'ENDED') {
      clearInterval(intervalId);
      io.to(gameInstance.roomId).emit('gameOver', { message: 'Partie terminée !' });
      console.log(`🛑 Partie terminée pour la room ${gameInstance.roomId}`);

      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      persistGameResults(gameInstance, durationSeconds);
    }
  }, 1000 / TICK_RATE);
}

module.exports = startGameLoop;