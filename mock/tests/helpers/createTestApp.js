const request = require('supertest');
const { createApp } = require('../../src/app');
const { itemsContract } = require('../fixtures/items');
const { stubResource } = require('../resources/stubs.resource');
const { healthResource } = require('../resources/health.resource');
const { mockResource } = require('../resources/mock.resource');

const active = new Set();

afterEach(() => {
  for (const close of active) close();
  active.clear();
});

async function createTestApp(options = {}) {
  const { app, close } = await createApp({ spec: itemsContract(), ...options });
  active.add(close);
  const client = request(app);
  return { client, stubs: stubResource(client), health: healthResource(client), mock: mockResource(client) };
}

module.exports = { createTestApp };
