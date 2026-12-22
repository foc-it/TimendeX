import test from 'node:test';
import assert from 'node:assert/strict';
import { TTLCache, classifyWebHardware, clearAllRuntimeCaches, debounce } from './perf.ts';

test('classifyWebHardware marks low-RAM or low-core devices as low tier', () => {
  assert.equal(classifyWebHardware({ deviceMemoryGb: 2, cpuCores: 8, saveData: false }), 'low');
  assert.equal(classifyWebHardware({ deviceMemoryGb: 8, cpuCores: 2, saveData: false }), 'low');
  assert.equal(classifyWebHardware({ deviceMemoryGb: 8, cpuCores: 8, saveData: true }), 'low');
  assert.equal(classifyWebHardware({ deviceMemoryGb: 8, cpuCores: 8, saveData: false }), 'high');
  assert.equal(classifyWebHardware({ deviceMemoryGb: 6, cpuCores: 6, saveData: false }), 'standard');
});

test('TTLCache bounds max entries via LRU eviction and clears globally', () => {
  const cache = new TTLCache<number>(2, 10_000);
  cache.set('a', 1);
  cache.set('b', 2);
  assert.equal(cache.get('a'), 1); // Refresh 'a'
  cache.set('c', 3); // Evicts 'b'
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.get('a'), 1);
  assert.equal(cache.get('c'), 3);

  clearAllRuntimeCaches();
  assert.equal(cache.get('a'), undefined);
});

test('debounce coalesces rapid calls cleanly', async () => {
  let count = 0;
  const bumped = debounce(() => { count++; }, 25);
  bumped();
  bumped();
  bumped();
  assert.equal(count, 0);
  await new Promise((r) => setTimeout(r, 45));
  assert.equal(count, 1);
});
