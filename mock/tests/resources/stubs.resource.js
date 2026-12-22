function stubResource(client) {
  const path = '/_mock/stubs';
  return {
    create: stub => client.post(path).send(stub),
    list: () => client.get(path),
    getById: id => client.get(path + '/' + id),
    remove: id => client.delete(path + '/' + id),
    clear: () => client.post(path + '/clear'),
  };
}

module.exports = { stubResource };
