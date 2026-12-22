function healthResource(client) {
  return { get: () => client.get('/_mock/health') };
}

module.exports = { healthResource };
