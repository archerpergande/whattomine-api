function mockResource(client) {
  return {
    getItem: id => client.get('/items/' + id),
    postItem: (id, body) => client.post('/items/' + id).send(body),
  };
}

module.exports = { mockResource };
