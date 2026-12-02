const mongoose = require('mongoose');

let dbConnected = false;

async function connectDatabase() {
  const uri = (process.env.MONGODB_URI || '').trim();
  if (!uri) {
    console.log('[DB] MONGODB_URI is empty — running in Local JSON fallback mode until MongoDB Atlas is connected.');
    dbConnected = false;
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    dbConnected = true;
    console.log('[DB] Connected to MongoDB Atlas successfully.');
    return true;
  } catch (err) {
    dbConnected = false;
    console.error('[DB] MongoDB Atlas connection failed — falling back to Local JSON mode:', err.message);
    return false;
  }
}

function isDbConnected() {
  return dbConnected && mongoose.connection.readyState === 1;
}

module.exports = { connectDatabase, isDbConnected };

