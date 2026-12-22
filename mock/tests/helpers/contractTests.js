const { loadOpenApi } = require('../../src/loaders/openApiLoader');

function contractTests(getClient) {
  let document;
  beforeAll(async () => {
    document = (await loadOpenApi()).document;
  });

  test.each([
    ['get', '/algorithms'],
    ['get', '/asics'],
    ['get', '/asics/{id}/history'],
    ['get', '/calculate'],
    ['post', '/calculate'],
    ['get', '/coins'],
    ['get', '/coins/{id}/stats_history'],
    ['get', '/custom_asics'],
    ['get', '/custom_gpus'],
    ['get', '/gpus'],
    ['get', '/gpus/{id}/history'],
    ['get', '/nicehash/{id}/stats_history'],
  ])('%s %s serves the documented JSON example', async (method, template) => {
    const operation = document.paths[template][method];
    const call = getClient()[method](template.replace('{id}', '42')).query({ api_token: 'sample' });
    if (operation.requestBody) call.send(operation.requestBody.content['application/json'].example);
    const response = await call.timeout(4000).expect(200).expect('Content-Type', /application\/json/);
    expect(response.body).toEqual(operation.responses[200].content['application/json'].example);
  });

  test('rejects unknown query parameters and missing calculation bodies', async () => {
    await getClient().get('/algorithms').query({ api_token: 'sample', extra: 'x' }).timeout(4000).expect(400);
    await getClient().post('/calculate').type('json').timeout(4000).expect(400);
  });
}

module.exports = { contractTests };
