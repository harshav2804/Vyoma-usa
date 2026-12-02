const mongoose = require('mongoose');

let dbConnected = false;
let lastDbError = '';

async function connectDatabase() {
  const uri = (process.env.MONGODB_URI || '').trim().replace(/^["']|["']$/g, '');
  if (!uri) {
    lastDbError = 'MONGODB_URI env var is missing or empty';
    console.log('[DB] MONGODB_URI is empty — running in Local JSON fallback mode until MongoDB Atlas is connected.');
    dbConnected = false;
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 20000,
      family: 4,
    });
    dbConnected = true;
    lastDbError = '';
    console.log('[DB] Connected to MongoDB Atlas successfully.');
    return true;
  } catch (err) {
    dbConnected = false;
    lastDbError = err.message || 'Unknown MongoDB connection error';
    console.error('[DB] MongoDB Atlas connection failed — falling back to Local JSON mode:', lastDbError);
    return false;
  }
}

function isDbConnected() {
  return dbConnected && mongoose.connection.readyState === 1;
}

function getLastDbError() {
  return lastDbError;
}

module.exports = { connectDatabase, isDbConnected, getLastDbError };

