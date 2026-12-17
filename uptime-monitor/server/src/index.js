require('dotenv').config();
const createApp = require('./app');
const connectDB = require('./config/db');
const { startScheduler } = require('./services/scheduler');

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    await connectDB(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/uptime-monitor');
    createApp().listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
    startScheduler(Number(process.env.AUTO_PING_INTERVAL_SEC) || 0);
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
})();
