import { test, expect } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { proxy } from '../src/lib/api/proxy';

let server: Server;
let origin: string;
let receivedCookie: string | undefined;
let receivedRange: string | undefined;
const previous = process.env.ATTENDANCE_UPSTREAM_URL;
test.beforeAll(async () => {
  server = createServer((req, res) => {
    receivedCookie = req.headers.cookie;
    receivedRange = req.headers.range;
    if (req.url === '/video.webm') {
      res.writeHead(206, {
        'Content-Type': 'video/webm',
        'Content-Range': 'bytes 2-5/10',
        'Accept-Ranges': 'bytes',
        'Content-Length': '4',
      });
      res.end(req.method === 'HEAD' ? undefined : '2345');
      return;
    }
    if (req.url?.endsWith('/advance')) {
      res.writeHead(409, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'FINALIZED', message: 'Already finalized' } }));
      return;
    }
    res.writeHead(201, {
      'Content-Type': 'application/json',
      'Set-Cookie': [
        'demo=abc; HttpOnly; Path=/api/v1; SameSite=Lax',
        'hint=1; Path=/; SameSite=Lax',
      ],
    });
    res.end(
      JSON.stringify({
        sessionId: 'sample',
        videoUrl: `${origin}/video.webm`,
        durationMs: 20000,
        overlays: [],
        snapshot: {
          state: 'ACTIVE',
          cursorMs: 0,
          rows: [],
          reviews: [],
          summary: { present: 0, late: 0, absent: 0, pending: 0, attendanceRate: null },
        },
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.ATTENDANCE_UPSTREAM_URL = `${origin}/api/v1/`;
});
test.afterAll(async () => {
  if (previous === undefined) delete process.env.ATTENDANCE_UPSTREAM_URL;
  else process.env.ATTENDANCE_UPSTREAM_URL = previous;
  await new Promise<void>((resolve) => server.close(() => resolve()));
});
test('HTTP proxy preserves cookies, signed same-origin media and byte-range semantics', async () => {
  const response = await proxy(
    new Request('http://app/api/v1/demo/sessions', {
      method: 'POST',
      headers: { cookie: 'owner=123', 'Idempotency-Key': crypto.randomUUID() },
    }),
    ['demo', 'sessions'],
  );
  expect(response.status).toBe(201);
  expect(receivedCookie).toBe('owner=123');
  expect(response.headers.getSetCookie()).toHaveLength(2);
  expect(response.headers.getSetCookie()[0]).toContain('Path=/;');
  const session = await response.json();
  expect(session.videoUrl).toMatch(/^\/api\/v1\/media\?token=/);
  const media = await proxy(
    new Request(`http://app${session.videoUrl}`, {
      headers: { range: 'bytes=2-5', cookie: 'demo=abc' },
    }),
    ['media'],
  );
  expect(media.status).toBe(206);
  expect(receivedRange).toBe('bytes=2-5');
  expect(receivedCookie).toBe('demo=abc');
  expect(media.headers.get('content-range')).toBe('bytes 2-5/10');
  expect(media.headers.get('accept-ranges')).toBe('bytes');
  expect(await media.text()).toBe('2345');
  const head = await proxy(
    new Request(`http://app${session.videoUrl}`, {
      method: 'HEAD',
      headers: { range: 'bytes=2-5' },
    }),
    ['media'],
  );
  expect(head.status).toBe(206);
  expect(head.headers.get('content-length')).toBe('4');
  expect(await head.text()).toBe('');
  const forged = await proxy(new Request('http://app/api/v1/media?token=bad.fake'), ['media']);
  expect(forged.status).toBe(403);
});
test('HTTP conflicts remain visible without fixture fallback', async () => {
  const result = await proxy(
    new Request('http://app/api/v1/demo/sessions/sample/advance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ throughMs: 4000 }),
    }),
    ['demo', 'sessions', 'sample', 'advance'],
  );
  expect(result.status).toBe(409);
  expect((await result.json()).error.code).toBe('FINALIZED');
});
