const TICK_RATE = 30;

function startGameLoop(io, gameInstance) {
  console.log(`Boucle de jeu démarrée pour la room ${gameInstance.roomId}`);
  gameInstance.state.status = 'PLAYING';
  let frameCount = 0;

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
        // Appel de la logique d'explosion en croix
        gameInstance.processExplosion(bomb, now);
      }
    }

    // 3. NETTOYAGE DES FLAMMES
    for (let i = state.explosions.length - 1; i >= 0; i--) {
      if (now >= state.explosions[i].disappearsAt) {
        state.explosions.splice(i, 1);
      }
    }

    // 4. DIFFUSION AU FRONTEND
    io.to(gameInstance.roomId).emit('gameStateUpdate', state);

    // 5. CONDITION DE FIN
    if (state.status === 'ENDED') {
      clearInterval(intervalId);
      io.to(gameInstance.roomId).emit('gameOver', { message: "Partie terminée !" });
    }

  }, 1000 / TICK_RATE);
}

module.exports = startGameLoop;