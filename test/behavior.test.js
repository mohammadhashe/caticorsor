const test = require('node:test'), assert = require('node:assert');
const B = require('../src/behavior'), store = require('../src/store');
const run = (b, cur, s) => { for (let i = 0; i < s * 60; i++) b.update(1 / 60, cur); };
test('follows, sits, sleeps, wakes', () => {
  const b = new B(0, 0, () => 1), cur = { x: 800, y: 300 };
  run(b, cur, 0.1); assert.equal(b.state, 'run');
  run(b, cur, 6); assert.equal(b.state, 'sit');
  run(b, cur, 14); assert.equal(b.state, 'sleep');
  b.update(1 / 60, { x: 200, y: 200 }); assert.equal(b.state, 'meow');
});
test('click swats far away and purrs on the cat', () => {
  const b = new B(100, 100);
  b.click(500, 500);
  for (let i = 0; i < 60 && b.state !== 'swat'; i++) b.update(1 / 60, { x: 500, y: 500 });
  assert.equal(b.state, 'swat'); assert.equal(b.x - b.dir * 90, 500); assert.equal(b.y - 65, 500);
  b.click(b.x, b.y - 55); assert.equal(b.state, 'purr');
});
test('bad settings are repaired', () => {
  const c = store.clean({ size: 99, color: 'x' });
  assert.equal(c.size, 2); assert.equal(c.color, '#050505');
});
const cfg = { follow: 1, size: 1, climb: true, remind: 1, mood: 'curious' };
const step = (b, cur, s, env, c = cfg) => { for (let i = 0; i < s * 60; i++) b.update(1 / 60, cur, c, env); };
test('carry, drop and land', () => {
  const b = new B(0, 0, () => 1), cur = { x: 50, y: 50 };
  step(b, cur, 0.1, { held: true }); assert.equal(b.state, 'held');
  step(b, cur, 0.1, {}); assert.equal(b.state, 'fall');
  step(b, cur, 0.7, {}); assert.notEqual(b.state, 'fall');
});
test('climbs a window and falls when it closes', () => {
  const b = new B(400, 700, () => 1), cur = { x: 400, y: 600 }, win = { x: 200, y: 500, width: 600, height: 300 };
  step(b, cur, 8, { win }, { ...cfg, remind: 0 }); assert.ok(b.perch); assert.equal(b.y, 500);
  step(b, cur, 0.05, {}, { ...cfg, remind: 0 }); assert.equal(b.state, 'fall');
});
test('eats fish, types, reminds', () => {
  const b = new B(0, 0, () => 1), cur = { x: 0, y: 0 };
  b.throwToy('fish', 300, 0); step(b, cur, 1.5, {}); assert.equal(b.toy, null);
  step(b, cur, 2.5, { keys: 9 }); assert.equal(b.state, 'type');
  b.work = 61; step(b, cur, 2, {}); assert.equal(b.state, 'remind');
});
test('petting cheers, neglect sulks', () => {
  const b = new B(0, 0, () => 1), cur = { x: 95, y: -65 };
  b.click(0, -55); assert.equal(b.joy, 82);
  b.joy = 5; step(b, cur, 6, {}, { ...cfg, remind: 0 }); assert.equal(b.state, 'sulk');
});
