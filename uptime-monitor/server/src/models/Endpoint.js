const mongoose = require('mongoose');

const endpointSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    url: { type: String, required: true, trim: true },
    method: { type: String, enum: ['GET', 'HEAD'], default: 'GET' },
    timeoutMs: { type: Number, default: 5000, min: 500, max: 30000 },
    slowThresholdMs: { type: Number, default: 800, min: 50, max: 30000 },
    // Denormalised snapshot of the latest check so the list view needs no extra query
    lastState: { type: String, enum: ['up', 'slow', 'down', 'unknown'], default: 'unknown' },
    lastStatusCode: { type: Number, default: null },
    lastResponseTime: { type: Number, default: null },
    lastCheckedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Endpoint', endpointSchema);
