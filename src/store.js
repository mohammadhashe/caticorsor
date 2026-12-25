const fs = require('fs');
const DEFAULTS = { color: '#050505', pattern: 'solid', hat: 'none', bowtie: false, name: '', mood: 'curious', remind: 50, climb: true, typing: true, focus: false, hideFull: true, lang: 'fa', volume: 0.5, joy: 70, seen: false, size: 1, follow: 1, sound: false, startup: false, paused: false };
const clamp = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
function clean(o) {
  const c = { ...DEFAULTS, ...o };
  c.size = clamp(c.size, 0.5, 2, 1); c.follow = clamp(c.follow, 0.4, 2.5, 1);
  if (!/^#[0-9a-f]{6}$/i.test(c.color)) c.color = DEFAULTS.color;
  c.remind = clamp(c.remind, 0, 180, 50); c.name = String(c.name).slice(0, 16);
  c.volume = clamp(c.volume, 0, 1, 0.5); c.joy = clamp(c.joy, 0, 100, 70); c.lang = c.lang === 'en' ? 'en' : 'fa';
  return c;
}
module.exports = {
  clean,
  load(file) { try { return clean(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { return clean(); } },
  save(file, c) { try { fs.writeFileSync(file, JSON.stringify(c)); } catch (e) { console.error(e); } },
};
