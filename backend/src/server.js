require('dotenv').config();
const app = require('./app');
const apiRoutes = require('./routes/api');
const { connectDatabase } = require('./config/database');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await connectDatabase();
  // Pre-warm all MongoDB images + SiteContent into RAM in background so first load is instant
  apiRoutes.warmCachesOnStartup();
  app.listen(PORT, () => {
    console.log(`[Vyoma USA API] Running on http://localhost:${PORT}`);
    console.log(`[Vyoma USA API] Health: http://localhost:${PORT}/api/health`);
  });
}

start();

