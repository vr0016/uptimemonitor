const Endpoint = require('../models/Endpoint');
const { runPing } = require('./pingService');

let timer = null;

function startScheduler(intervalSec) {
  if (!intervalSec || intervalSec <= 0) return;
  let running = false;
  timer = setInterval(async () => {
    if (running) return; // skip if the previous round is still in progress
    running = true;
    try {
      const endpoints = await Endpoint.find();
      await Promise.allSettled(endpoints.map((e) => runPing(e)));
    } catch (err) {
      console.error('Scheduler error:', err.message);
    } finally {
      running = false;
    }
  }, intervalSec * 1000);
  console.log(`Auto-ping enabled every ${intervalSec}s`);
}

function stopScheduler() {
  if (timer) clearInterval(timer);
}

module.exports = { startScheduler, stopScheduler };
