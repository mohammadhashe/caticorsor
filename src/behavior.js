// Pure state machine: no DOM, no Electron. Positions are in screen DIP.
(function (root) {
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  const BUSY = { swat: 0.6, purr: 2, meow: 1.2, roll: 1.6, stretch: 2, crouch: 0.9, land: 0.5, remind: 7, scared: 1.2, lick: 2.5, scratch: 2 };
  const MOOD = { lazy: { nap: 9, hunt: 25, play: 0.05 }, playful: { nap: 25, hunt: 4, play: 0.35 }, curious: { nap: 16, hunt: 10, play: 0.15 } };
  class Behavior {
    constructor(x = 0, y = 0, rnd = Math.random) {
      Object.assign(this, { x, y, rnd, state: 'idle', t: 0, still: 0, dir: 1, speed: 0, last: null, events: [],
        joy: 70, vy: 0, floor: y, fast: 0, cool: 3, work: 0, toy: null, perch: null });
    }
    set(s) { if (s !== this.state) { this.state = s; this.t = 0; this.events.push(s); } }
    drop(y) { this.perch = null; this.vy = 0; this.floor = y; this.set('fall'); }
    throwToy(kind, x, y) { this.toy = { kind, x, y, vx: 0, life: 25 }; this.still = 0; }
    // The paw tip lands 90 px ahead and 65 px above the cat's feet (times size),
    // so the cat stands beside the click and never covers it.
    click(cx, cy, size = 1, area) {
      if (this.state === 'held' || this.state === 'fall') return;
      if (Math.hypot(cx - this.x, cy - (this.y - 55 * size)) < 60 * size) { this.still = 0; if (this.state !== 'purr') this.joy = Math.min(100, this.joy + 12); this.set('purr'); return; }
      let dir = cx < this.x ? 1 : -1;
      if (area && cx + dir * 150 * size > area.x + area.width) dir = -1;
      if (area && cx + dir * 150 * size < area.x) dir = 1;
      this.still = 0; this.perch = null;
      this.strike = { x: cx + dir * 90 * size, y: cy + 65 * size, dir };
    }
    go(tx, ty, dt, cfg) {
      const d = Math.hypot(tx - this.x, ty - this.y);
      if (d < 8) return true;
      this.set(d > 260 ? 'run' : 'walk');
      const v = (this.state === 'run' ? 520 : 170) * cfg.follow, step = Math.min(d, v * dt);
      this.x += (tx - this.x) / d * step; this.y += (ty - this.y) / d * step;
      if (Math.abs(tx - this.x) > 4) this.dir = tx < this.x ? 1 : -1;
      return false;
    }
    update(dt, cur, cfg = { follow: 1, size: 1 }, env = {}) {
      const mood = MOOD[cfg.mood] || MOOD.curious, area = env.area || { x: -1e5, y: -1e5, width: 2e5, height: 2e5 };
      const tired = env.tired || env.night;
      this.joy = Math.max(0, this.joy - dt / 60);
      if (tired) cfg = { ...cfg, follow: cfg.follow * 0.7 };
      const moved = this.last ? Math.hypot(cur.x - this.last.x, cur.y - this.last.y) : 0;
      this.last = { x: cur.x, y: cur.y };
      this.t += dt; this.cool -= dt; this.still = moved > 1.5 ? 0 : this.still + dt;
      if (this.toy) {
        const o = this.toy; o.life -= dt;
        o.x = cl(o.x + o.vx * dt, area.x + 30, area.x + area.width - 30); o.vx *= Math.exp(-2 * dt);
        if (o.life <= 0) this.toy = null;
      }
      if (env.held) { this.perch = null; this.set('held'); this.x = cur.x; this.y = cur.y + 95 * cfg.size; return this; }
      if (this.state === 'held') { this.drop(Math.min(this.y + 160, area.y + area.height)); return this; }
      if (this.state === 'fall') {
        this.vy += 1400 * dt; this.y = Math.min(this.floor, this.y + this.vy * dt);
        if (this.y >= this.floor) this.set('land');
        return this;
      }
      if (this.state === 'pounce') {
        const k = Math.min(1, this.t / 0.45), { a, b } = this.jump;
        this.x = a.x + (b.x - a.x) * k; this.y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 110;
        if (k === 1) this.set('swat');
        return this;
      }
      if (this.strike) {
        const k = this.strike, d = Math.hypot(k.x - this.x, k.y - this.y), step = 2200 * dt;
        this.dir = k.dir;
        if (d <= step) { this.x = k.x; this.y = k.y; this.strike = null; this.state = 'idle'; this.set('swat'); }
        else { this.x += (k.x - this.x) / d * step; this.y += (k.y - this.y) / d * step; this.set('run'); }
        return this;
      }
      if (moved / dt > 2500 && this.cool <= 0 && Math.hypot(cur.x - this.x, cur.y - this.y + 55) < 60) { this.cool = 8; this.set('scared'); return this; }
      if (BUSY[this.state] && this.t < BUSY[this.state]) return this;
      if (this.state === 'crouch') {
        this.jump = { a: { x: this.x, y: this.y }, b: { x: cur.x + this.dir * 30, y: cur.y + 50 } };
        this.set('pounce'); return this;
      }
      if (cfg.focus) {
        this.perch = null;
        if (this.go(area.x + area.width - 90, area.y + area.height - 5, dt, cfg)) this.set('sleep');
        return this;
      }
      this.work += dt;
      if (cfg.remind && this.work > cfg.remind * 60) {
        this.perch = null;
        if (this.go(area.x + area.width / 2, area.y + area.height / 2, dt, cfg)) { this.work = 0; this.set('remind'); }
        return this;
      }
      if (this.toy) {
        const o = this.toy; this.perch = null;
        if (this.go(o.x + (o.x > this.x ? -45 : 45), o.y, dt, cfg)) {
          this.dir = o.x < this.x ? 1 : -1;
          if (o.kind === 'fish') { this.toy = null; this.joy = Math.min(100, this.joy + 25); this.set('purr'); }
          else { this.set('swat'); o.vx = -this.dir * (350 + this.rnd() * 300); }
        }
        return this;
      }
      if (env.keys >= 5) { this.still = 0; this.set('type'); return this; }
      this.fast = moved / dt > 1600 ? this.fast + dt : Math.max(0, this.fast - dt / 2);
      if (this.fast > 0.25 && this.cool <= 0) {
        this.fast = 0; this.cool = mood.hunt; this.perch = null; this.dir = cur.x < this.x ? 1 : -1; this.set('crouch'); return this;
      }
      const w = cfg.climb ? env.win : null;
      if (this.perch) {
        const p = this.perch;
        if (!w || Math.abs(w.x - p.x) + Math.abs(w.y - p.y) > 3 || Math.abs(cur.y - p.y) > 300) {
          this.drop(Math.min(p.y + 200, area.y + area.height)); return this;
        }
        if (this.go(cl(cur.x, p.x + 40, p.x + p.width - 40), p.y, dt, cfg)) this.set(this.still > mood.nap ? 'sleep' : 'sit');
        return this;
      }
      if (w && this.still > 5 && this.still < mood.nap && w.y > area.y + 120 && cur.x > w.x && cur.x < w.x + w.width) {
        if (this.go(cl(cur.x, w.x + 40, w.x + w.width - 40), w.y, dt, cfg)) { this.y = w.y; this.perch = { ...w }; }
        return this;
      }
      if (this.state === 'sleep') { if (moved > 1.5) this.set('meow'); return this; }
      const side = cur.x >= this.x ? -1 : 1, tx = cur.x + side * 95 * cfg.size, ty = cur.y + 65 * cfg.size;
      const chasing = this.state === 'walk' || this.state === 'run';
      if (Math.hypot(tx - this.x, ty - this.y) > (chasing ? 8 : 70 * cfg.size)) this.go(tx, ty, dt, cfg);
      else if ((this.dir = cur.x < this.x ? 1 : -1) && this.still > mood.nap * (tired ? 0.5 : 1)) this.set('sleep');
      else if (this.joy < 25 && this.still > 3) { this.dir = -this.dir; this.set('sulk'); }
      else if (this.state === 'sit' && this.rnd() < dt * 0.12) this.set(this.rnd() < 0.5 ? 'lick' : 'scratch');
      else if (this.still > mood.nap - 4) { if (this.state === 'sit') this.set('stretch'); }
      else if (this.still > 3) {
        if (this.state === 'idle' && this.rnd() < dt * mood.play) this.set(this.rnd() < 0.7 ? 'roll' : 'meow');
        else if (this.still > 5 || this.state !== 'idle') this.set('sit');
      } else this.set('idle');
      return this;
    }
  }
  if (typeof module !== 'undefined') module.exports = Behavior; else root.Behavior = Behavior;
})(this);
