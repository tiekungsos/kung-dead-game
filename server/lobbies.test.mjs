import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { attach, SEATS } from './rooms.mjs';

test('private rooms require a code, only joinable public rooms appear in the browser and quick play', { timeout: 8000 }, async t => {
  const server = http.createServer();
  attach(server, { wait: { lobby: 0.1, back: 0.1, empty: 0.1 } });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const sockets = [];
  t.after(() => { for (const ws of sockets) ws.close(); server.close(); });
  const request = async (message, type) => {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/ws');
    sockets.push(ws);
    await once(ws, 'open');
    const reply = new Promise(resolve => {
      ws.onmessage = event => {
        const m = JSON.parse(event.data);
        if (m.t === type || m.t === 'no') resolve(m);
      };
    });
    ws.send(JSON.stringify(message));
    return { ws, data: await reply };
  };
  const join = (how, code) => request({ t: 'join', how, code, name: 'Player' }, 'room');
  const list = async () => {
    const { ws, data } = await request({ t: 'list' }, 'list');
    ws.close();
    return data.list;
  };
  const hidden = await join('new');
  assert.equal(hidden.data.open, false);
  assert.deepEqual(await list(), []);
  assert.equal((await join('code', hidden.data.code)).data.seats.length, 2);
  const first = await join('quick');
  assert.equal(first.data.open, true);
  const second = await join('public');
  assert.notEqual(first.data.code, second.data.code);
  assert.deepEqual(await list(), [first, second].map(({ data }) => ({ code: data.code, host: 'Player', players: 1, capacity: SEATS })));
  assert.equal((await join('quick')).data.code, first.data.code);
  for (let i = 2; i < SEATS; i++) await join('code', first.data.code);
  assert.equal((await join('code', first.data.code)).data.t, 'no');
  assert.deepEqual((await list()).map(r => r.code), [second.data.code]);
  const started = new Promise(resolve => { second.ws.onmessage = e => { if (JSON.parse(e.data).t === 'go') resolve(); }; });
  second.ws.send(JSON.stringify({ t: 'start' }));
  await started;
  assert.deepEqual(await list(), []);
});
