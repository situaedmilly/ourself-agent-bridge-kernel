import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('live runtime exposes the persisted morph reality on loopback and rejects writes', async t => {
  const port = 49329;
  const child = spawn(process.execPath, ['live-server.mjs'], {
    cwd: new URL('.', import.meta.url),
    env: { ...process.env, THIRDEYE_MORPH_PORT: String(port) },
    stdio: ['ignore','pipe','pipe']
  });
  let output = '';
  child.stdout.on('data', chunk => { output += chunk.toString(); });
  child.stderr.on('data', chunk => { output += chunk.toString(); });
  t.after(() => { if (!child.killed) child.kill('SIGTERM'); });
  let health;
  for (let i=0;i<50;i++) {
    try {
      const response = await fetch('http://127.0.0.1:'+port+'/health');
      if (response.ok) { health = await response.json(); break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve,100));
  }
  assert.ok(health, 'live server did not become healthy; output: '+output);
  assert.equal(health.status,'LIVE');
  assert.equal(health.reality_version,'0.4.0');
  assert.equal(health.primitive_count,6);
  assert.equal(health.authority,'UNCHANGED');
  const reality = await (await fetch('http://127.0.0.1:'+port+'/reality')).json();
  assert.equal(reality.live_status,'LOADED_AND_VALIDATED');
  assert.equal(reality.graph.nodes.length,56);
  assert.equal(reality.graph.edges.length,58);
  const write = await fetch('http://127.0.0.1:'+port+'/reality',{method:'POST'});
  assert.equal(write.status,405);
  assert.equal((await write.json()).external_effect,false);
});
