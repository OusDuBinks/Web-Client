const mongoose = require('mongoose');
require('dotenv').config();

// Connexion à MongoDB via l'URI du fichier .env
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB Connecté : ${conn.connection.host}`);
  } catch (error) {
    console.error(`Erreur de connexion MongoDB : ${error.message}`);
    process.exit(1); // Arrête le serveur si la base est inaccessible
  }
};

module.exports = connectDB;