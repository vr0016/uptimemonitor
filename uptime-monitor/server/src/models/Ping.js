const mongoose = require('mongoose');

// One document per check -> a time series of results per endpoint.
const pingSchema = new mongoose.Schema({
  endpoint: { type: mongoose.Schema.Types.ObjectId, ref: 'Endpoint', required: true },
  statusCode: { type: Number, default: null }, // null when no HTTP response (timeout / network error)
  responseTime: { type: Number, required: true }, // ms
  state: { type: String, enum: ['up', 'slow', 'down'], required: true },
  error: { type: String, default: null }, // 'timeout', 'ENOTFOUND', ...
  checkedAt: { type: Date, default: Date.now },
});

pingSchema.index({ endpoint: 1, checkedAt: -1 });
// Keep 30 days of history
pingSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

module.exports = mongoose.model('Ping', pingSchema);
