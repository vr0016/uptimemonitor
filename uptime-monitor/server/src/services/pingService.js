const axios = require('axios');
const Endpoint = require('../models/Endpoint');
const Ping = require('../models/Ping');
const { assertPublicUrl } = require('../utils/urlSafety');

/**
 * down  -> no response (timeout/network error) or HTTP status >= 400
 * slow  -> 2xx/3xx but slower than the endpoint's threshold
 * up    -> 2xx/3xx within threshold
 */
function classify({ statusCode, responseTime, slowThresholdMs }) {
  if (statusCode === null || statusCode === undefined || statusCode >= 400) return 'down';
  return responseTime > slowThresholdMs ? 'slow' : 'up';
}

/** Performs the real HTTP request and returns a plain result object (no DB access). */
async function checkEndpoint(endpoint) {
  const start = process.hrtime.bigint();
  const elapsed = () => Math.round(Number(process.hrtime.bigint() - start) / 1e6);

  try {
    const res = await axios({
      url: endpoint.url,
      method: endpoint.method,
      timeout: endpoint.timeoutMs,
      maxRedirects: 0, // redirects are not followed (prevents redirect-based SSRF); 3xx counts as a response
      validateStatus: () => true, // never throw on HTTP status - we want to record 404/500 too
      responseType: 'stream', // we only need headers; avoid downloading large bodies
    });
    const responseTime = elapsed();
    if (res.data && typeof res.data.destroy === 'function') res.data.destroy();
    const statusCode = res.status;
    return {
      statusCode,
      responseTime,
      error: null,
      state: classify({ statusCode, responseTime, slowThresholdMs: endpoint.slowThresholdMs }),
    };
  } catch (err) {
    const isTimeout = err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT';
    return {
      statusCode: null,
      responseTime: isTimeout ? endpoint.timeoutMs : elapsed(),
      error: isTimeout ? 'timeout' : err.code || 'network_error',
      state: 'down',
    };
  }
}

/** Runs a check, stores the Ping document and refreshes the endpoint snapshot. */
async function runPing(endpoint) {
  await assertPublicUrl(endpoint.url); // re-check at ping time (DNS can change)
  const result = await checkEndpoint(endpoint);
  const ping = await Ping.create({ endpoint: endpoint._id, ...result });
  await Endpoint.updateOne(
    { _id: endpoint._id },
    {
      lastState: result.state,
      lastStatusCode: result.statusCode,
      lastResponseTime: result.responseTime,
      lastCheckedAt: ping.checkedAt,
    }
  );
  return ping;
}

module.exports = { classify, checkEndpoint, runPing };
