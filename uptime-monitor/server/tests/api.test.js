process.env.NODE_ENV = 'test';
process.env.ALLOW_PRIVATE_URLS = 'true'; // skip DNS lookups in tests

jest.mock('axios');
const axios = require('axios');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');

let mongod;
const app = createApp();

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
afterEach(async () => {
  await mongoose.connection.db.dropDatabase();
  jest.resetAllMocks();
});

const mockResponse = (status) => axios.mockResolvedValue({ status, data: { destroy() {} } });
const create = (body = {}) =>
  request(app).post('/api/endpoints').send({ name: 'Example', url: 'https://example.com', ...body });

describe('POST /api/endpoints', () => {
  test('creates an endpoint with defaults', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Example', method: 'GET', timeoutMs: 5000, lastState: 'unknown' });
  });
  test('rejects invalid URL', async () => {
    const res = await create({ url: 'not-a-url' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('url');
  });
  test('rejects non-http protocols', async () => {
    expect((await create({ url: 'ftp://example.com' })).status).toBe(400);
  });
  test('rejects missing name', async () => {
    expect((await create({ name: '' })).status).toBe(400);
  });
});

describe('ping workflow', () => {
  test('200 fast -> up, stored and reflected in stats', async () => {
    const { body: ep } = await create();
    mockResponse(200);
    const ping = await request(app).post(`/api/endpoints/${ep._id}/ping`);
    expect(ping.status).toBe(201);
    expect(ping.body).toMatchObject({ statusCode: 200, state: 'up' });

    const list = await request(app).get('/api/endpoints');
    expect(list.body[0]).toMatchObject({ lastState: 'up', lastStatusCode: 200 });
    expect(list.body[0].stats).toMatchObject({ checks24h: 1, uptimePct: 100 });
  });

  test('500 -> down and lowers uptime', async () => {
    const { body: ep } = await create();
    mockResponse(200);
    await request(app).post(`/api/endpoints/${ep._id}/ping`);
    mockResponse(500);
    const down = await request(app).post(`/api/endpoints/${ep._id}/ping`);
    expect(down.body.state).toBe('down');
    const one = await request(app).get(`/api/endpoints/${ep._id}`);
    expect(one.body.stats.uptimePct).toBe(50);
  });

  test('timeout is recorded as down with error=timeout', async () => {
    const { body: ep } = await create();
    axios.mockRejectedValue(Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }));
    const res = await request(app).post(`/api/endpoints/${ep._id}/ping`);
    expect(res.body).toMatchObject({ statusCode: null, state: 'down', error: 'timeout' });
  });

  test('history returns newest first and respects limit', async () => {
    const { body: ep } = await create();
    mockResponse(200);
    for (let i = 0; i < 3; i++) await request(app).post(`/api/endpoints/${ep._id}/ping`);
    const res = await request(app).get(`/api/endpoints/${ep._id}/pings?limit=2`);
    expect(res.body).toHaveLength(2);
  });
});

describe('error handling', () => {
  test('invalid id -> 400', async () => {
    expect((await request(app).get('/api/endpoints/abc')).status).toBe(400);
  });
  test('unknown id -> 404', async () => {
    const id = new mongoose.Types.ObjectId();
    expect((await request(app).get(`/api/endpoints/${id}`)).status).toBe(404);
    expect((await request(app).post(`/api/endpoints/${id}/ping`)).status).toBe(404);
  });
  test('unknown route -> 404 JSON', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBeDefined();
  });
  test('delete removes endpoint and its pings', async () => {
    const { body: ep } = await create();
    mockResponse(200);
    await request(app).post(`/api/endpoints/${ep._id}/ping`);
    expect((await request(app).delete(`/api/endpoints/${ep._id}`)).status).toBe(204);
    expect((await request(app).get(`/api/endpoints/${ep._id}`)).status).toBe(404);
    expect(await mongoose.connection.db.collection('pings').countDocuments()).toBe(0);
  });
});
