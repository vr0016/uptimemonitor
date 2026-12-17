const dns = require('dns').promises;
const net = require('net');
const ApiError = require('./ApiError');

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    if (l.startsWith('::ffff:') && net.isIPv4(l.slice(7))) return isPrivateIp(l.slice(7));
    return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80');
  }
  return true; // unknown format -> treat as unsafe
}

/**
 * SSRF guard: the server makes outbound requests on behalf of users, so we refuse
 * URLs that resolve to loopback/private/link-local addresses.
 */
async function assertPublicUrl(url) {
  if (process.env.ALLOW_PRIVATE_URLS === 'true') return;
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
  let addresses;
  if (net.isIP(host)) {
    addresses = [{ address: host }];
  } else {
    try {
      addresses = await dns.lookup(host, { all: true });
    } catch {
      throw new ApiError(400, 'Hostname could not be resolved');
    }
  }
  if (addresses.some((a) => isPrivateIp(a.address))) {
    throw new ApiError(400, 'Private or internal addresses are not allowed');
  }
}

module.exports = { isPrivateIp, assertPublicUrl };
