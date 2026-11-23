const Game = require('../gameEngine/game');
const startGameLoop = require('../gameEngine/gameLoop');

// Variable globale temporaire pour stocker les parties en cours
const activeGames = {}; 

module.exports = function setupSockets(io) {
  
  // Lorsqu'un joueur se connecte au site
  io.on('connection', (socket) => {
    console.log(` Joueur connecté : ${socket.id}`);

    // ==========================================
    // 1. REJOINDRE UN SALON (LOBBY)
    // ==========================================
    socket.on('joinRoom', (data) => {
      const { roomId, pseudo } = data;
      
      // Rejoindre le channel Socket.IO
      socket.join(roomId);
      
      // Stocker les infos du joueur dans la session du socket
      socket.data.pseudo = pseudo;
      socket.data.roomId = roomId;

      // Si la partie n'existe pas encore dans ce salon, on l'instancie
      if (!activeGames[roomId]) {
        activeGames[roomId] = new Game(roomId);
        console.log(`🗺️ Nouvelle carte générée pour la room ${roomId}`);
      }

      // AJOUT : On ajoute le joueur dans le GameState (ce qui lui assigne ses coordonnées)
      activeGames[roomId].addPlayer(socket.id, pseudo);

      // On compte le nombre de joueurs directement dans le GameState
      const playerCount = Object.keys(activeGames[roomId].state.players).length;

      console.log(`👤 ${pseudo} (${socket.id}) a rejoint la room ${roomId}`);

      // Avertir tous les gens dans la room que quelqu'un est arrivé
      io.to(roomId).emit('roomUpdated', { 
        roomId: roomId,
        playerCount: playerCount,
        message: `${pseudo} a rejoint la partie !` 
      });

      // MODIFIÉ : Si la room a au moins 1 joueur (POUR LE TEST) et que le jeu n'est pas encore lancé
      if (playerCount >= 1 && activeGames[roomId].state.status === 'WAITING') {
        io.to(roomId).emit('gameReady', { 
            message: "La partie commence !",
            gameState: activeGames[roomId].state 
        });
        
        // AJOUT : On lance la boucle de jeu serveur !
        startGameLoop(io, activeGames[roomId]);
      }
    });

    // ==========================================
    // 2. RÉCEPTION DES INPUTS JOUEURS (EN JEU)
    // ==========================================
    socket.on('playerMove', (direction) => {
      const roomId = socket.data.roomId;
      if (!roomId || !activeGames[roomId]) return;

      // AJOUT : On passe l'input au moteur de jeu pour qu'il vérifie les murs et modifie le X/Y
      activeGames[roomId].processMove(socket.id, direction);
      console.log(`${socket.data.pseudo} se déplace vers ${direction}`);
    });

    socket.on('placeBomb', () => {
      const roomId = socket.data.roomId;
      if (!roomId || !activeGames[roomId]) return;

      // Déclenche la méthode fraîchement créée
      activeGames[roomId].placeBomb(socket.id);
      console.log(`💣 ${socket.data.pseudo} a posé une bombe`);
    });

    // ==========================================
    // 3. DÉCONNEXION (FERMETURE DU NAVIGATEUR)
    // ==========================================
    socket.on('disconnect', () => {
      console.log(` Joueur déconnecté : ${socket.id}`);
      const roomId = socket.data.roomId;
      
      if (roomId && activeGames[roomId]) {
        // Avertir les autres joueurs du salon
        io.to(roomId).emit('roomUpdated', { 
          message: `${socket.data.pseudo || 'Un joueur'} a quitté.` 
        });
        
        //  AJOUT : Retirer le joueur du GameState s'il quitte en pleine partie
        if (activeGames[roomId].state.players[socket.id]) {
            delete activeGames[roomId].state.players[socket.id];
            console.log(`🧹 ${socket.data.pseudo} retiré du GameState de la room ${roomId}`);
        }
        
        // Si le salon est vide, on peut nettoyer la mémoire
        if (Object.keys(activeGames[roomId].state.players).length === 0) {
            delete activeGames[roomId];
            console.log(`🗑️ Room ${roomId} vide, partie supprimée de la mémoire.`);
        }
      }
    });
  });
};