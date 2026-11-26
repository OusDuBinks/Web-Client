class Game {
  constructor(roomId) {
    this.roomId = roomId;
    this.state = {
      status: 'WAITING',
      timer: 180,
      players: {},
      bombs: [],
      explosions: [],
      map: this.generateMap()
    };
  }

  generateMap() {
    const width = 11;
    const height = 11;
    const map = [];
    for (let y = 0; y < height; y++) {
      const row = [];
      for (let x = 0; x < width; x++) {
        if (x === 0 || x === width - 1 || y === 0 || y === height - 1 || (x % 2 === 0 && y % 2 === 0)) {
          row.push(1); // Mur
        } else if ((x < 3 && y < 3) || (x > width - 4 && y > height - 4) || (x > width - 4 && y < 3) || (x < 3 && y > height - 4)) {
          row.push(0); // Spawn vide
        } else {
          row.push(Math.random() > 0.3 ? 2 : 0); // Brique
        }
      }
      map.push(row);
    }
    map[1][1] = 0; map[1][2] = 0; map[2][1] = 0;
    map[9][9] = 0; map[9][8] = 0; map[8][9] = 0;
    map[1][9] = 0; map[1][8] = 0; map[2][9] = 0;
    map[9][1] = 0; map[9][2] = 0; map[8][1] = 0;
    return map;
  }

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
      bombPower: 2, // Portée de l'explosion
      maxBombs: 1,  // Nombre de bombes simultanées
      isAlive: true
    };
  }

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
      
      // 0 = vide, 10 = Vitesse, 11 = Bombe+, 12 = Flamme+
      if (tile === 0 || tile >= 10) {
        // Vérifier qu'il n'y a pas une bombe sur la case de destination
        const hasBomb = this.state.bombs.some(b => b.x === targetX && b.y === targetY);
        if (hasBomb) return; // On ne peut pas marcher sur une bombe

        player.x = targetX;
        player.y = targetY;

        // LOGIQUE RÔLE 5 : Ramassage des bonus
        if (tile >= 10) {
          this.state.map[targetY][targetX] = 0; // On retire l'item
          if (tile === 10) player.speed += 1;
          if (tile === 11) player.maxBombs += 1;
          if (tile === 12) player.bombPower += 1;
          console.log(`🎁 ${player.pseudo} a ramassé un bonus ! (Type: ${tile})`);
        }
      }
    }
  }

  // LOGIQUE RÔLE 1 : Poser une bombe
  placeBomb(socketId) {
    const player = this.state.players[socketId];
    if (!player || !player.isAlive) return;

    // Vérifier la limite de bombes du joueur
    const activeBombs = this.state.bombs.filter(b => b.ownerId === socketId).length;
    if (activeBombs >= player.maxBombs) return;

    // Éviter de poser deux bombes sur la même case
    const bombExists = this.state.bombs.some(b => b.x === player.x && b.y === player.y);
    if (bombExists) return;

    this.state.bombs.push({
      id: `bomb_${Date.now()}`,
      ownerId: socketId,
      x: player.x,
      y: player.y,
      power: player.bombPower,
      explodeAt: Date.now() + 3000 // Explose dans 3 secondes
    });
  }

  // LOGIQUE RÔLE 1 & 5 : Algorithme d'explosion et drop d'items
  processExplosion(bomb, now) {
    const directions = [
      { dx: 0, dy: 0 },  // Centre
      { dx: 1, dy: 0 },  // Droite
      { dx: -1, dy: 0 }, // Gauche
      { dx: 0, dy: 1 },  // Bas
      { dx: 0, dy: -1 }  // Haut
    ];

    directions.forEach(dir => {
      // Propagation de la flamme jusqu'à la portée (bomb.power)
      const limit = (dir.dx === 0 && dir.dy === 0) ? 0 : bomb.power;
      
      for (let i = 0; i <= limit; i++) {
        let tx = bomb.x + dir.dx * i;
        let ty = bomb.y + dir.dy * i;

        if (tx < 0 || tx >= 11 || ty < 0 || ty >= 11) break;

        const tile = this.state.map[ty][tx];
        
        // 1. Un mur indestructible stoppe immédiatement l'explosion
        if (tile === 1) break;

        // 2. On ajoute une flamme visuelle
        this.state.explosions.push({ x: tx, y: ty, disappearsAt: now + 500 });

        // 3. Tuer les joueurs présents sur cette case
        Object.values(this.state.players).forEach(p => {
          if (p.x === tx && p.y === ty && p.isAlive) {
            p.isAlive = false;
            console.log(`💀 ${p.pseudo} a été éliminé dans une explosion !`);
          }
        });

        // 4. Détruire les bombes qui seraient touchées (réaction en chaîne)
        // (À implémenter dans une V2 plus complexe)

        // 5. Si c'est une brique (2), on la détruit et on s'arrête
        if (tile === 2) {
          // RÔLE 5 : Probabilité de générer un bonus (30% de chance d'avoir un item)
          const dropRoll = Math.random();
          if (dropRoll < 0.10) this.state.map[ty][tx] = 10; // 10% Vitesse
          else if (dropRoll < 0.20) this.state.map[ty][tx] = 11; // 10% Bombe Max
          else if (dropRoll < 0.30) this.state.map[ty][tx] = 12; // 10% Puissance Flamme
          else this.state.map[ty][tx] = 0; // 70% Rien
          
          break; // La brique absorbe la flamme, l'explosion n'aille pas plus loin
        }

        // 6. Si c'est un bonus au sol, la flamme le détruit
        if (tile >= 10) {
          this.state.map[ty][tx] = 0;
          break;
        }
      }
    });
  }
}

module.exports = Game;