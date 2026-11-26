class Game {
  constructor(roomId) {
    this.roomId = roomId;
    this.isSaved = false;
    this.events = [`Partie créée dans le salon ${roomId}`];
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
          row.push(1);
        } else if ((x < 3 && y < 3) || (x > width - 4 && y > height - 4) || (x > width - 4 && y < 3) || (x < 3 && y > height - 4)) {
          row.push(0);
        } else {
          row.push(Math.random() > 0.3 ? 2 : 0);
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
      bombPower: 2,
      maxBombs: 1,
      kills: 0,
      bombsPlaced: 0,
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

      if (tile === 0 || tile >= 10) {
        const hasBomb = this.state.bombs.some(b => b.x === targetX && b.y === targetY);
        if (hasBomb) return;

        player.x = targetX;
        player.y = targetY;

        if (tile >= 10) {
          this.state.map[targetY][targetX] = 0;
          if (tile === 10) player.speed += 1;
          if (tile === 11) player.maxBombs += 1;
          if (tile === 12) player.bombPower += 1;
        }
      }
    }
  }

  placeBomb(socketId) {
    const player = this.state.players[socketId];
    if (!player || !player.isAlive) return;

    const activeBombs = this.state.bombs.filter(b => b.ownerId === socketId).length;
    if (activeBombs >= player.maxBombs) return;

    const bombExists = this.state.bombs.some(b => b.x === player.x && b.y === player.y);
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

  processExplosion(bomb, now) {
    const directions = [
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 }
    ];

    const killer = this.state.players[bomb.ownerId];

    directions.forEach(dir => {
      const limit = (dir.dx === 0 && dir.dy === 0) ? 0 : bomb.power;

      for (let i = 0; i <= limit; i++) {
        let tx = bomb.x + dir.dx * i;
        let ty = bomb.y + dir.dy * i;

        if (tx < 0 || tx >= 11 || ty < 0 || ty >= 11) break;

        const tile = this.state.map[ty][tx];
        if (tile === 1) break;

        this.state.explosions.push({ x: tx, y: ty, disappearsAt: now + 500 });

        Object.values(this.state.players).forEach(p => {
          if (p.x === tx && p.y === ty && p.isAlive) {
            p.isAlive = false;

            if (killer && killer.id !== p.id) {
              killer.kills += 1;
              this.events.push(`${killer.pseudo} a éliminé ${p.pseudo}`);
            } else {
              this.events.push(`${p.pseudo} s'est éliminé avec sa propre bombe`);
            }
          }
        });

        if (tile === 2) {
          const dropRoll = Math.random();
          if (dropRoll < 0.10) this.state.map[ty][tx] = 10;
          else if (dropRoll < 0.20) this.state.map[ty][tx] = 11;
          else if (dropRoll < 0.30) this.state.map[ty][tx] = 12;
          else this.state.map[ty][tx] = 0;
          break;
        }

        if (tile >= 10) {
          this.state.map[ty][tx] = 0;
          break;
        }
      }
    });
  }
}

module.exports = Game;