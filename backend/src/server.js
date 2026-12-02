require('dotenv').config();
const app = require('./app');
const apiRoutes = require('./routes/api');
const { connectDatabase } = require('./config/database');

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  const connected = await connectDatabase();
  // Pre-warm all MongoDB images + SiteContent into RAM in background so first load is instant
  apiRoutes.warmCachesOnStartup();

  // If Atlas wasn't reachable at boot (e.g. cold start or IP whitelist just added), auto-retry every 15s until connected
  if (!connected && (process.env.MONGODB_URI || '').trim()) {
    const retryTimer = setInterval(async () => {
      const ok = await connectDatabase();
      if (ok) {
        clearInterval(retryTimer);
        apiRoutes.warmCachesOnStartup();
      }
    }, 15000);
    if (typeof retryTimer.unref === 'function') retryTimer.unref();
  }

  app.listen(PORT, () => {
    console.log(`[Vyoma USA API] Running on http://localhost:${PORT}`);
    console.log(`[Vyoma USA API] Health: http://localhost:${PORT}/api/health`);
  });
}

start();

