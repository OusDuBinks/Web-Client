class Game {
  constructor(roomId) {
    this.roomId = roomId;
    this.isSaved = false;
    this.events = [`Partie créée dans le salon ${roomId}`];

    // État global de la partie envoyé aux joueurs
    this.state = {
      status: 'WAITING',
      timer: 180,
      players: {},
      bombs: [],
      explosions: [],
      map: this.generateMap()
    };
  }

  // Génère une grille 11x11 (0 = vide, 1 = mur fixe, 2 = caisse destructible)
  generateMap() {
    const width = 11;
    const height = 11;
    const map = [];

    for (let y = 0; y < height; y++) {
      const row = [];
      for (let x = 0; x < width; x++) {
        if (x === 0 || x === width - 1 || y === 0 || y === height - 1 || (x % 2 === 0 && y % 2 === 0)) {
          row.push(1);
        } else if ((x < 3 && y < 3) || (x > width - 4 && y > height - 4) || (x > width - 4 && y < 3) || (x < 3 && y > height - 4)) {
          row.push(0); // Laisse les 4 coins libres pour le départ
        } else {
          row.push(Math.random() > 0.3 ? 2 : 0);
        }
      }
      map.push(row);
    }

    // Sécurise les cases autour des 4 points d'apparition
    map[1][1] = 0; map[1][2] = 0; map[2][1] = 0;
    map[9][9] = 0; map[9][8] = 0; map[8][9] = 0;
    map[1][9] = 0; map[1][8] = 0; map[2][9] = 0;
    map[9][1] = 0; map[9][2] = 0; map[8][1] = 0;
    return map;
  }

  // Ajoute un joueur dans un des 4 coins avec ses statistiques de départ
  addPlayer(socketId, pseudo, color = 'white') {
    const spawns = [{ x: 1, y: 1 }, { x: 9, y: 9 }, { x: 9, y: 1 }, { x: 1, y: 9 }];
    const playerIndex = Object.keys(this.state.players).length;
    const spawnPoint = spawns[playerIndex % 4];

    this.state.players[socketId] = {
      id: socketId,
      pseudo: pseudo,
      color: color,
      x: spawnPoint.x,
      y: spawnPoint.y,
      speed: 3,
      bombPower: 2,
      maxBombs: 1,
      kills: 0,
      bombsPlaced: 0,
      isAlive: true
    };
  }

  // Élimine tout joueur vivant se trouvant sur une flamme encore active
  checkExplosionDamage(now = Date.now()) {
    const activeExplosions = this.state.explosions.filter((exp) => now < exp.disappearsAt);
    if (activeExplosions.length === 0) return;

    Object.values(this.state.players).forEach((p) => {
      if (!p.isAlive) return;

      const hitExplosion = activeExplosions.find((exp) => exp.x === p.x && exp.y === p.y);
      if (!hitExplosion) return;

      p.isAlive = false;
      const killer = this.state.players[hitExplosion.ownerId];

      if (killer && killer.id !== p.id) {
        killer.kills += 1;
        this.events.push(`${killer.pseudo} a éliminé ${p.pseudo}`);
      } else {
        this.events.push(`${p.pseudo} s'est éliminé avec sa propre bombe`);
      }
    });
  }

  // Déplace le joueur si la case cible est libre et applique les bonus ramassés
  processMove(socketId, direction) {
    const player = this.state.players[socketId];
    if (!player || !player.isAlive) return;

    let targetX = player.x;
    let targetY = player.y;

    if (direction === 'UP') targetY -= 1;
    if (direction === 'DOWN') targetY += 1;
    if (direction === 'LEFT') targetX -= 1;
    if (direction === 'RIGHT') targetX += 1;

    if (targetX >= 0 && targetX < 11 && targetY >= 0 && targetY < 11) {
      const tile = this.state.map[targetY][targetX];

      if (tile === 0 || tile >= 10) {
        const hasBomb = this.state.bombs.some((b) => b.x === targetX && b.y === targetY);
        if (hasBomb) return;

        player.x = targetX;
        player.y = targetY;

        // Si le joueur entre dans une flamme active, il est immédiatement éliminé
        this.checkExplosionDamage(Date.now());
        if (!player.isAlive) return;

        // Ramassage d'un bonus (10 = vitesse, 11 = bombes, 12 = portée)
        if (tile >= 10) {
          this.state.map[targetY][targetX] = 0;
          if (tile === 10) player.speed += 1;
          if (tile === 11) player.maxBombs += 1;
          if (tile === 12) player.bombPower += 1;
        }
      }
    }
  }

  // Pose une bombe sur la case du joueur s'il n'a pas atteint sa limite
  placeBomb(socketId) {
    const player = this.state.players[socketId];
    if (!player || !player.isAlive) return;

    const activeBombs = this.state.bombs.filter((b) => b.ownerId === socketId).length;
    if (activeBombs >= player.maxBombs) return;

    const bombExists = this.state.bombs.some((b) => b.x === player.x && b.y === player.y);
    if (bombExists) return;

    player.bombsPlaced += 1;

    this.state.bombs.push({
      id: `bomb_${Date.now()}_${Math.random()}`,
      ownerId: socketId,
      x: player.x,
      y: player.y,
      power: player.bombPower,
      explodeAt: Date.now() + 3000
    });
  }

  // Propage l'explosion en croix sur exactement `bomb.power` cases par branche
  processExplosion(bomb, now) {
    const directions = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 }
    ];

    const addFlame = (x, y) => {
      this.state.explosions.push({
        x,
        y,
        ownerId: bomb.ownerId,
        disappearsAt: now + 500
      });

      // Déclenche en chaîne toute autre bombe touchée par la flamme
      const chainedBomb = this.state.bombs.find((b) => b.x === x && b.y === y);
      if (chainedBomb && chainedBomb.explodeAt > now) {
        chainedBomb.explodeAt = now;
      }
    };

    // Case centrale de la bombe
    addFlame(bomb.x, bomb.y);

    // Propagation dans les 4 directions jusqu'à `bomb.power` cases
    directions.forEach((dir) => {
      for (let step = 1; step <= bomb.power; step++) {
        const tx = bomb.x + dir.dx * step;
        const ty = bomb.y + dir.dy * step;

        if (tx < 0 || tx >= 11 || ty < 0 || ty >= 11) break;

        const tile = this.state.map[ty][tx];
        if (tile === 1) break; // Un mur fixe bloque la flamme

        addFlame(tx, ty);

        // Détruit la caisse et fait apparaître un bonus (45 % de chance au total, 15 % par type)
        if (tile === 2) {
          const dropRoll = Math.random();
          if (dropRoll < 0.15) this.state.map[ty][tx] = 10;      // ⚡ Vitesse
          else if (dropRoll < 0.30) this.state.map[ty][tx] = 11; // 💣 Nombre de bombes
          else if (dropRoll < 0.45) this.state.map[ty][tx] = 12; // 🔥 Portée de flamme
          else this.state.map[ty][tx] = 0;
          break;
        }

        // Détruit un bonus déjà posé au sol et arrête la branche
        if (tile >= 10) {
          this.state.map[ty][tx] = 0;
          break;
        }
      }
    });

    // Applique immédiatement les dégâts aux joueurs présents dans la zone
    this.checkExplosionDamage(now);
  }
}

module.exports = Game;