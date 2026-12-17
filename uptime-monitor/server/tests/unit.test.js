const { classify } = require('../src/services/pingService');
const { isPrivateIp } = require('../src/utils/urlSafety');

describe('classify()', () => {
  const slowThresholdMs = 800;
  test('200 within threshold is up', () => {
    expect(classify({ statusCode: 200, responseTime: 120, slowThresholdMs })).toBe('up');
  });
  test('200 above threshold is slow', () => {
    expect(classify({ statusCode: 200, responseTime: 1500, slowThresholdMs })).toBe('slow');
  });
  test('3xx counts as up', () => {
    expect(classify({ statusCode: 301, responseTime: 100, slowThresholdMs })).toBe('up');
  });
  test('404 and 500 are down', () => {
    expect(classify({ statusCode: 404, responseTime: 50, slowThresholdMs })).toBe('down');
    expect(classify({ statusCode: 500, responseTime: 50, slowThresholdMs })).toBe('down');
  });
  test('no status code (timeout) is down', () => {
    expect(classify({ statusCode: null, responseTime: 5000, slowThresholdMs })).toBe('down');
  });
});

describe('isPrivateIp()', () => {
  test.each(['127.0.0.1', '10.0.0.5', '192.168.1.1', '172.16.0.1', '169.254.169.254', '::1', 'fd00::1'])(
    '%s is private',
    (ip) => expect(isPrivateIp(ip)).toBe(true)
  );
  test.each(['8.8.8.8', '1.1.1.1', '172.32.0.1'])('%s is public', (ip) => expect(isPrivateIp(ip)).toBe(false));
});
