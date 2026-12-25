// Original procedural cat: skeleton, poses, gait, tail, blink/gaze, effects. Faces left.
(function (root) {
  const P = (y, hx, hy, leg, rear, tail, curl, wave, x = {}) =>
    ({ y, hx, hy, leg, rear, tail, curl, wave, pitch: 0, roll: 0, mouth: 0, happy: 0, paw: 0, puff: 0, ...x });
  const POSES = {
    idle: P(42, -26, -80, 30, 30, -1.15, -0.05, 0.08),
    walk: P(42, -30, -76, 30, 30, -1.4, -0.03, 0.07),
    run: P(38, -40, -66, 28, 28, -0.35, -0.05, 0.12),
    sit: P(40, -20, -86, 30, 8, -0.1, -0.17, 0.05, { pitch: -0.45 }),
    sleep: P(22, -34, -34, 6, 6, 0.5, 0.27, 0.01, { happy: 1 }),
    roll: P(40, -26, -74, 22, 22, -0.8, -0.1, 0.1, { roll: 1, happy: 1 }),
    stretch: P(30, -46, -50, 26, 40, -1.5, -0.08, 0.04, { pitch: 0.38, mouth: 1, happy: 1 }),
    swat: P(42, -30, -78, 30, 30, -1.3, 0.1, 0.18, { paw: 1 }),
    purr: P(38, -24, -76, 26, 26, -1.5, 0.12, 0.05, { happy: 1 }),
    meow: P(42, -26, -84, 30, 30, -1.45, 0.06, 0.1, { mouth: 1, happy: 1 }),
    crouch: P(24, -44, -46, 14, 16, 0.1, -0.02, 0.3, { pitch: 0.25 }),
    pounce: P(40, -50, -72, 24, 24, -0.3, -0.04, 0.05, { pitch: -0.3, paw: 1, mouth: 1 }),
    held: P(50, -20, -92, 44, 40, 1.4, 0.05, 0.1, { pitch: -0.9 }),
    fall: P(44, -28, -82, 40, 40, -1.5, 0, 0.1),
    land: P(24, -30, -56, 14, 14, -1, 0, 0.1),
    type: P(40, -24, -80, 28, 8, -0.1, -0.17, 0.12, { pitch: -0.3 }),
    remind: P(34, -36, -68, 26, 36, -1.5, -0.08, 0.1, { pitch: 0.25, mouth: 1, happy: 1 }),
    lick: P(40, -26, -62, 30, 8, -0.1, -0.17, 0.04, { pitch: -0.4, happy: 1, mouth: 0.4 }),
    scratch: P(40, -22, -70, 30, 8, -0.1, -0.15, 0.08, { pitch: -0.45, happy: 1 }),
    scared: P(54, -28, -76, 44, 44, -1.55, 0, 0.03, { puff: 1, mouth: 0.7 }),
    sulk: P(40, -12, -70, 30, 8, 0.4, 0.2, 0.02, { pitch: -0.4, happy: 1 }),
  };
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (dt, rate) => 1 - Math.exp(-rate * dt);
  const TAU = Math.PI * 2;

  class Cat {
    constructor() {
      this.p = { ...POSES.idle }; this.tail = Array(12).fill(-0.1);
      Object.assign(this, { time: 0, phase: 0, blink: 3, ear: 0, earT: 2, look: [0, 0], fx: [], zT: 0, state: 'idle', st: 0 });
    }
    burst(kind, n, x, y) {
      for (let i = 0; i < n; i++) this.fx.push({ kind, x, y, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 60, life: 1 });
    }
    update(dt, state, look = [0, 0]) {
      if (state !== this.state) {
        this.state = state; this.st = 0;
        if (state === 'purr') this.burst('heart', 5, -20, -110);
        if (state === 'swat') { this.burst('star', 4, -90, -65); this.burst('flash', 1, -90, -52); }
      }
      this.time += dt; this.st += dt; this.look = look;
      const target = POSES[state] || POSES.idle;
      for (const k in target) this.p[k] = lerp(this.p[k], target[k], ease(dt, k === 'paw' ? 22 : 8));
      this.phase += dt * (state === 'run' ? 2.8 : state === 'walk' ? 1.5 : 0);
      this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4;
      this.earT -= dt; if (this.earT < 0) { this.ear = 0.22; this.earT = 2 + Math.random() * 4; }
      this.ear *= Math.exp(-9 * dt);
      // Tail: each segment follows its target more lazily than the one before.
      this.tail.forEach((a, i) => {
        const goal = this.p.curl + Math.sin(this.time * (state === 'run' ? 9 : 2.6) - i * 0.45) * this.p.wave;
        this.tail[i] = lerp(a, goal, ease(dt, 16 - i));
      });
      this.zT -= dt;
      if (state === 'sleep' && this.zT < 0) { this.zT = 1; this.fx.push({ kind: 'z', x: -45, y: -65, vx: -12, vy: -28, life: 2 }); }
      this.fx = this.fx.filter(f => (f.life -= dt) > 0);
      for (const f of this.fx) { f.x += f.vx * dt; f.y += f.vy * dt; }
    }
    // Shapes are drawn twice: a fat white pass (sticker outline), then fur.
    silhouette(c, fill, edge, stripes) {
      const p = this.p, gait = this.state === 'walk' || this.state === 'run';
      c.fillStyle = c.strokeStyle = fill; c.lineCap = c.lineJoin = 'round';
      const blob = (x, y, rx, ry, r = 0) => {
        c.beginPath(); c.ellipse(x, y, rx, ry, r, 0, TAU);
        if (edge) { c.lineWidth = edge; c.stroke(); } c.fill();
      };
      const line = (pts, w) => {
        c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        c.lineWidth = w + edge; c.stroke();
      };
      const bob = gait ? Math.abs(Math.sin(this.phase * TAU)) * (this.state === 'run' ? 6 : 2.5) : Math.sin(this.time * 2) * 0.8;
      const y = -p.y - bob, chest = [-14, y + p.pitch * 26], hip = [24, y - p.pitch * 14];
      let x = hip[0] + 14, ty = hip[1] - 8, a = p.tail; const tail = [[x, ty]];
      this.tail.forEach(s => { a += s; x += Math.cos(a) * 7; ty += Math.sin(a) * 7; tail.push([x, ty]); });
      line(tail, 12 + p.puff * 13);
      const offs = this.state === 'run' ? [0, 0.1, 0.5, 0.6] : [0, 0.5, 0.75, 0.25];
      [[-24, chest, p.leg], [-6, chest, p.leg], [12, hip, p.rear], [30, hip, p.rear]].forEach(([lx, j, len], i) => {
        if (this.state === 'type' && i < 2) { line([[lx, j[1]], [-34 + i * 16, -16 - Math.max(0, Math.sin(this.time * 22 + i * Math.PI)) * 12]], 14); return; }
        const ph = (this.phase + offs[i]) * TAU, stride = gait ? (this.state === 'run' ? 18 : 10) : 0;
        let foot = [lx + Math.cos(ph) * stride, Math.min(-6, j[1] + len + 6) - Math.max(0, Math.sin(ph)) * stride * 0.6];
        if (i === 0 && p.paw > 0.02) {
          const s = Math.sin(Math.min(1, this.st / 0.45) * Math.PI);
          foot = [lerp(foot[0], -52 - s * 30, p.paw), lerp(foot[1], -30 - s * 35, p.paw)];
        }
        if (i === 0 && this.state === 'lick') foot = [-38, -50 + Math.sin(this.time * 9) * 5];
        if (i === 2 && this.state === 'scratch') foot = [-6 + Math.sin(this.time * 34) * 5, -66];
        line([[lx, j[1]], foot], 14); blob(foot[0] - 2, foot[1], 9, 7);
      });
      blob(hip[0], hip[1], 23, 22); blob(chest[0], chest[1], 23, 24);
      line([chest, hip], 38);
      const hx = p.hx, hy = p.hy - bob * 0.6 + (this.state === 'purr' ? Math.sin(this.time * 30) * 0.7 : 0);
      for (const [ex, lean, tw] of [[-20, -0.25, 0], [16, 0.35, this.ear]]) {
        c.save(); c.translate(hx + ex, hy - 18); c.rotate(lean + tw);
        c.beginPath(); c.moveTo(-13, 4); c.quadraticCurveTo(-5, -30, 0, -32); c.quadraticCurveTo(6, -28, 13, 4); c.closePath();
        if (edge) { c.lineWidth = edge; c.stroke(); } c.fill(); c.restore();
      }
      blob(hx, hy, 33, 29);
      if (stripes) {
        c.strokeStyle = stripes;
        for (const sx of [-4, 12, 28]) line([[sx, y - 21], [sx - 4, y - 6]], 5);
        for (const sx of [-10, 0, 10]) line([[hx + sx, hy - 27], [hx + sx, hy - 19]], 4);
      }
      return { hx, hy, hip };
    }
    extras(c, hx, hy, look) {
      const dot = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
      const tri = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(hx + x, hy + y)); c.fill(); };
      if (look.pattern === 'calico') { dot(hx + 16, hy - 14, 13, 11, '#e8892b'); dot(16, -44, 14, 12, '#e8892b'); dot(-14, -36, 10, 11, '#f4f0e8'); }
      if (look.pattern === 'siamese') { dot(hx - 16, hy + 7, 17, 15, '#4a332a'); tri([[-30, -20], [-25, -48], [-14, -24]], '#4a332a'); tri([[10, -24], [25, -48], [29, -18]], '#4a332a'); }
      if (look.bowtie) { tri([[0, 25], [-13, 18], [-13, 33]], '#e0344c'); tri([[0, 25], [13, 18], [13, 33]], '#e0344c'); }
      if (look.hat === 'party') { tri([[-12, -26], [3, -62], [16, -25]], '#7b5cd6'); dot(hx + 3, hy - 62, 5, 5, '#ffc83d'); }
      if (look.hat === 'beanie') { c.fillStyle = '#2f9e8f'; c.beginPath(); c.arc(hx, hy - 18, 22, Math.PI, TAU); c.fill(); dot(hx, hy - 42, 6, 6, '#f4f0e8'); }
    }
    face(c, hx, hy) {
      const shut = this.p.happy > 0.5, sleeping = this.state === 'sleep';
      const [lx, ly] = this.look;
      c.strokeStyle = '#f0b429'; c.lineWidth = 3.5; c.lineCap = 'round';
      for (const [ex, rx] of [[-24, 4], [-3, 7]]) {
        const x = hx + ex + lx * 2.5, y = hy - 1 + ly * 2;
        c.beginPath();
        if (shut) c.arc(x, y + (sleeping ? -3 : 3), rx + 1, sleeping ? 0.2 : Math.PI + 0.2, sleeping ? Math.PI - 0.2 : TAU - 0.2);
        else c.ellipse(x, y, rx, this.blink < 0 ? 0.8 : 8, 0, 0, TAU);
        c.stroke();
      }
      const m = this.p.mouth;
      if (m > 0.1) {
        c.fillStyle = '#a32638'; c.beginPath(); c.ellipse(hx - 16, hy + 12, 10, 11 * m, 0, 0, Math.PI); c.fill();
        c.fillStyle = '#ef8a92'; c.beginPath(); c.ellipse(hx - 16, hy + 12 + 7 * m, 6, 3 * m, 0, 0, TAU); c.fill();
        c.fillStyle = '#fff';
        for (const fx of [-23, -12]) { c.beginPath(); c.moveTo(hx + fx, hy + 12); c.lineTo(hx + fx + 3, hy + 12 + 6 * m); c.lineTo(hx + fx + 6, hy + 12); c.fill(); }
      }
    }
    // (ox, oy) is the point on the ground under the cat.
    draw(c, ox, oy, size, dir, look = { color: '#050505', stripes: false }) {
      c.save(); c.translate(ox, oy); c.scale(size, size);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(4, 0, 50, 7, 0, 0, TAU); c.fill();
      c.save(); c.scale(dir, 1);
      if (this.state === 'crouch') c.translate(Math.sin(this.time * 28) * 3, 0);
      const r = this.state === 'roll' ? Math.min(1, this.st / 1.5) * TAU * this.p.roll : 0;
      c.translate(0, -48); c.rotate(r); c.translate(0, 48);
      this.silhouette(c, '#f8f8f3', 12);
      const { hx, hy, hip } = this.silhouette(c, look.color, 0, look.pattern === 'stripes' && 'rgba(120,45,0,.55)');
      this.extras(c, hx, hy, look);
      c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2;
      c.beginPath(); c.arc(hip[0] - 4, hip[1], 20, -0.3, 1.3); c.stroke();
      this.face(c, hx, hy);
      // The grooming paw is drawn last so the head does not hide it.
      if (this.state === 'lick' || this.state === 'scratch') {
        const lick = this.state === 'lick', w = Math.sin(this.time * (lick ? 9 : 34)) * 5;
        const [x0, y0, x1, y1] = lick ? [-18, -22, -42, -44 + w] : [26, -28, 2 + w, -68];
        for (const [col, width] of [['#f8f8f3', 20], [look.color, 12]]) {
          c.strokeStyle = col; c.lineWidth = width; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0, y1, x1, y1); c.stroke();
        }
      }
      c.restore();
      if (this.state === 'type') {
        c.fillStyle = '#d8dbe2'; c.strokeStyle = '#555'; c.lineWidth = 2; c.fillRect(-48 * dir - 25, -14, 50, 14); c.strokeRect(-48 * dir - 25, -14, 50, 14);
      }
      if (look.name) { c.fillStyle = '#222'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.strokeText(look.name, 0, 22); c.fillText(look.name, 0, 22); }
      if (this.state === 'remind') {
        c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath(); c.ellipse(0, -165, 105, 28, 0, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = '#111'; c.font = 'bold 17px Tahoma, sans-serif'; c.textAlign = 'center'; c.fillText(look.lang === 'en' ? 'Break time, drink water!' : 'وقت استراحته، آب بخور!', 0, -159);
      }
      // Effects and bubble are not mirrored as text.
      for (const f of this.fx) {
        c.save(); c.translate(f.x * dir, f.y); c.globalAlpha = Math.min(1, f.life);
        c.fillStyle = { heart: '#e8506e', star: '#ffc83d', flash: '#fff3b0', z: '#5b6ee1' }[f.kind];
        c.font = `bold ${f.kind === 'flash' ? 48 : 20}px sans-serif`; c.textAlign = 'center';
        c.fillText({ heart: '♥', star: '★', flash: '✸', z: 'Z' }[f.kind], 0, 0); c.restore();
      }
      if (this.state === 'meow') {
        const bx = -38 * dir;
        c.fillStyle = '#fff'; c.strokeStyle = '#111'; c.lineWidth = 3;
        for (const [x, y, rx, ry] of [[bx, -156, 48, 20], [bx + 14 * dir, -130, 6, 5], [bx + 20 * dir, -119, 4, 3]]) {
          c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); c.stroke();
        }
        c.fillStyle = '#111'; c.font = 'bold 22px "Comic Sans MS", sans-serif'; c.textAlign = 'center'; c.fillText('MEOW!', bx, -148);
      }
      c.restore();
    }
  }
  const api = { Cat, POSES };
  if (typeof module !== 'undefined') module.exports = api; else Object.assign(root, api);
})(this);
