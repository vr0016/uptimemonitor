const { z } = require('zod');
const Endpoint = require('../models/Endpoint');
const Ping = require('../models/Ping');
const { runPing } = require('../services/pingService');
const { assertPublicUrl } = require('../utils/urlSafety');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const createSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  url: z
    .string()
    .trim()
    .url('Must be a valid URL')
    .refine((u) => /^https?:\/\//i.test(u), 'Only http and https URLs are allowed'),
  method: z.enum(['GET', 'HEAD']).default('GET'),
  timeoutMs: z.coerce.number().int().min(500).max(30000).default(5000),
  slowThresholdMs: z.coerce.number().int().min(50).max(30000).default(800),
});

const updateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  timeoutMs: z.coerce.number().int().min(500).max(30000),
  slowThresholdMs: z.coerce.number().int().min(50).max(30000),
});

const findOr404 = async (id) => {
  const endpoint = await Endpoint.findById(id);
  if (!endpoint) throw new ApiError(404, 'Endpoint not found');
  return endpoint;
};

// Uptime % and average latency over the last 24h, computed in MongoDB
async function statsByEndpoint(ids) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rows = await Ping.aggregate([
    { $match: { endpoint: { $in: ids }, checkedAt: { $gte: since } } },
    {
      $group: {
        _id: '$endpoint',
        total: { $sum: 1 },
        ok: { $sum: { $cond: [{ $ne: ['$state', 'down'] }, 1, 0] } },
        avgResponseTime: { $avg: { $cond: [{ $ne: ['$statusCode', null] }, '$responseTime', null] } },
      },
    },
  ]);
  const map = new Map();
  rows.forEach((r) =>
    map.set(String(r._id), {
      checks24h: r.total,
      uptimePct: Math.round((r.ok / r.total) * 1000) / 10,
      avgResponseTime: r.avgResponseTime === null ? null : Math.round(r.avgResponseTime),
    })
  );
  return map;
}

const withStats = (doc, stats) => ({
  ...doc.toObject(),
  stats: stats.get(String(doc._id)) || { checks24h: 0, uptimePct: null, avgResponseTime: null },
});

exports.create = asyncHandler(async (req, res) => {
  const data = createSchema.parse(req.body);
  await assertPublicUrl(data.url);
  const endpoint = await Endpoint.create(data);
  res.status(201).json(withStats(endpoint, new Map()));
});

exports.list = asyncHandler(async (req, res) => {
  const endpoints = await Endpoint.find().sort({ createdAt: -1 });
  const stats = await statsByEndpoint(endpoints.map((e) => e._id));
  res.json(endpoints.map((e) => withStats(e, stats)));
});

exports.getOne = asyncHandler(async (req, res) => {
  const endpoint = await findOr404(req.params.id);
  const stats = await statsByEndpoint([endpoint._id]);
  res.json(withStats(endpoint, stats));
});

exports.remove = asyncHandler(async (req, res) => {
  const endpoint = await findOr404(req.params.id);
  await Promise.all([endpoint.deleteOne(), Ping.deleteMany({ endpoint: endpoint._id })]);
  res.status(204).end();
});

exports.update = asyncHandler(async (req, res) => {
  const data = updateSchema.parse(req.body);
  const endpoint = await findOr404(req.params.id);
  endpoint.name = data.name;
  endpoint.timeoutMs = data.timeoutMs;
  endpoint.slowThresholdMs = data.slowThresholdMs;
  await endpoint.save();
  const stats = await statsByEndpoint([endpoint._id]);
  res.json(withStats(endpoint, stats));
});

exports.pingNow = asyncHandler(async (req, res) => {
  const endpoint = await findOr404(req.params.id);
  const ping = await runPing(endpoint);
  res.status(201).json(ping);
});

exports.history = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
  const endpoint = await findOr404(req.params.id);
  const pings = await Ping.find({ endpoint: endpoint._id }).sort({ checkedAt: -1 }).limit(limit);
  res.json(pings); // newest first
});
