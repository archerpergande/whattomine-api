const { EventEmitter } = require('node:events');
const { ResponseSender } = require('../../../src/api/responseSender');

let sender, res;
const response = { status: 200, body: 'value' };

beforeEach(() => {
  jest.useFakeTimers();
  sender = new ResponseSender();
  res = Object.assign(new EventEmitter(), {
    status: jest.fn().mockReturnThis(), set: jest.fn().mockReturnThis(),
    get: jest.fn(), type: jest.fn(), end: jest.fn(),
    writableFinished: false, destroy: jest.fn(() => res.emit('close')),
  });
});
afterEach(() => jest.useRealTimers());

test.each([
  [undefined, false, '"value"'],
  ['application/json', false, '"value"'],
  ['text/plain', false, 'value'],
  ['application/json', true, 'value'],
])('writes %s with raw=%s and waits for finish', async (type, raw, expected) => {
  res.get.mockReturnValue(type);
  const headers = type ? { 'Content-Type': type } : undefined;
  const sent = sender.sendAndWait(res, { response: { ...response, headers }, raw });
  expect(res.status).toHaveBeenCalledWith(200);
  expect(res.set).toHaveBeenCalledWith(headers || {});
  expect(res.end).toHaveBeenCalledWith(expected);
  res.emit('finish');
  await expect(sent).resolves.toBe(true);
  expect(res.eventNames()).toEqual([]);
});

test.each(['destroyed', 'writableEnded'])('skips a response already marked %s', async flag => {
  res[flag] = true;
  await expect(sender.sendAndWait(res, { response })).resolves.toBe(false);
  expect(res.end).not.toHaveBeenCalled();
});

test.each([true, false])('close reflects writableFinished=%s', async finished => {
  const sent = sender.sendAndWait(res, { response: { status: 204 } });
  expect(res.end).toHaveBeenCalledWith();
  res.writableFinished = finished;
  res.emit('close');
  await expect(sent).resolves.toBe(finished);
  expect(res.eventNames()).toEqual([]);
});

test.each(['throw', 'event'])('rejects a write failure via %s and removes listeners', async kind => {
  const error = new Error('write failed');
  if (kind === 'throw') res.end.mockImplementation(() => { throw error; });
  const sent = sender.sendAndWait(res, { response });
  if (kind === 'event') res.emit('error', error);
  await expect(sent).rejects.toBe(error);
  expect(res.eventNames()).toEqual([]);
});

test.each(['cancel', 'destroy', 'deliver'])('delayed response handles %s without leaking timers', async action => {
  const sent = sender.sendAndWait(res, { response, delayMs: 100 });
  jest.advanceTimersByTime(99);
  expect(res.end).not.toHaveBeenCalled();
  if (action === 'cancel') sender.cancelPending();
  if (action === 'destroy') res.destroyed = true;
  jest.advanceTimersByTime(1);
  if (action === 'deliver') res.emit('finish');
  await expect(sent).resolves.toBe(action === 'deliver');
  expect(res.end).toHaveBeenCalledTimes(action === 'deliver' ? 1 : 0);
  expect(jest.getTimerCount()).toBe(0);
  expect(res.eventNames()).toEqual([]);
});
