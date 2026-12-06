import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { projectQuota } from '../quota.js';
import { createSampleDashboard } from '../sample-data.js';

test('sample snapshot is fictional and quota states differ', () => {
  const { services, providers } = createSampleDashboard();
  assert.deepEqual(services.map(service => service.name), [
    'Sample AI Service A',
    'Sample AI Service B',
    'Sample AI Service C',
    'Sample Music Bench'
  ]);
  assert.deepEqual(services.map(service => service.plan), [
    'Demo Plan Alpha',
    'Demo Plan Beta',
    'Demo Plan Gamma',
    'Demo Plan Delta'
  ]);
  assert.deepEqual(services.map(service => service.amount), [42, 777, 120, 3.33]);
  assert.ok(services.every(service => String(service.payment_method).startsWith('サンプル')));
  assert.ok(providers.every(provider => provider.label.startsWith('Sample connector')));

  const blob = JSON.stringify({ services, providers });
  assert.equal(blob.includes('@'), false);
  assert.equal(blob.includes('http://'), false);
  assert.equal(blob.includes('https://'), false);
  assert.equal(/[A-Za-z]:\\/.test(blob), false);

  const metrics = services.flatMap(service => service.metrics);
  const fresh = metrics.find(metric => metric.label === 'Sample A · Session');
  const stale = metrics.find(metric => metric.label === 'Sample D · Short');
  assert.equal(projectQuota(fresh, new Date()).stale, false);
  assert.equal(projectQuota(stale, new Date()).stale, true);
  assert.equal(projectQuota(stale, new Date()).cycle, 'rolling');
});

test('the demo page does not call a backend', async () => {
  const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(app.includes('fetch('), false);
  assert.equal(app.includes('localStorage'), false);
  assert.equal(app.includes('sessionStorage'), false);
  assert.equal(html.includes('type="password"'), false);
  assert.match(html, /fictional sample data/i);
  assert.match(html, /架空のサンプル/);
});
