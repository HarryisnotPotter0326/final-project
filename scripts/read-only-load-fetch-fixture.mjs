import assert from 'node:assert/strict';

globalThis.fetch = async (url, options) => {
  assert.equal(url.href, 'http://127.0.0.1:8080/api/course?page=0&size=10');
  assert.equal(options.headers.Authorization, 'Bearer test-token');
  assert.equal(options.redirect, 'manual');
  if (process.env.LOAD_TEST_FIXTURE === 'mixed') {
    globalThis.fixtureCalls = (globalThis.fixtureCalls ?? 0) + 1;
    if (globalThis.fixtureCalls === 2) return new Response('', { status: 302, headers: { location: 'https://example.com' } });
    if (globalThis.fixtureCalls === 3) return new Response('', { status: 500 });
  }
  return new Response('{}', { status: 200 });
};
