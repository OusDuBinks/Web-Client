const TICK_RATE = 30;

function startGameLoop(io, gameInstance) {
  console.log(`⏱️ Boucle de jeu démarrée pour la room ${gameInstance.roomId}`);
  gameInstance.state.status = 'PLAYING';
  let frameCount = 0;
  const initialPlayerCount = Object.keys(gameInstance.state.players).length;

  const intervalId = setInterval(() => {
    frameCount++;
    const now = Date.now();
    const state = gameInstance.state;

    // 1. MISE À JOUR DU CHRONOMÈTRE
    if (frameCount % TICK_RATE === 0 && state.timer > 0) {
      state.timer -= 1;
      if (state.timer === 0) state.status = 'ENDED'; 
    }

    // 2. MISE À JOUR DES BOMBES ET EXPLOSIONS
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

    // 4. CONDITION DE VICTOIRE (Dernier survivant ou élimination en test solo)
    const alivePlayers = Object.values(state.players).filter((p) => p.isAlive);
    if ((initialPlayerCount >= 2 && alivePlayers.length <= 1) || (initialPlayerCount === 1 && alivePlayers.length === 0)) {
      state.status = 'ENDED';
    }

    // 5. DIFFUSION AU FRONTEND
    io.to(gameInstance.roomId).emit('gameStateUpdate', state);

    // 6. CONDITION DE FIN
    if (state.status === 'ENDED') {
      clearInterval(intervalId);
      io.to(gameInstance.roomId).emit('gameOver', { message: "Partie terminée !" });
      console.log(`🛑 Partie terminée pour la room ${gameInstance.roomId}`);
    }

  }, 1000 / TICK_RATE);
}

module.exports = startGameLoop;