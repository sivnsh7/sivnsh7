import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'cards');
const cfg = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
await mkdir(out, { recursive: true });

let data = { sample: true, stats: {}, languages: [], days: [] };
try {
  data = JSON.parse(await readFile(path.join(here, 'data', 'github.json'), 'utf8'));
} catch {}
const sample = data.sample !== false;

const themes = {
  dark: {
    bg: '#0B0D12', panel: '#111722', border: '#293241', text: '#EEF2F7',
    muted: '#91A0B4', empty: '#192231',
    levels: ['#192231', '#25384B', '#34556D', '#4D7890', '#E1141A'],
    accent: '#E1141A'
  },
  light: {
    bg: '#F5F7FA', panel: '#FFFFFF', border: '#D9E0E8', text: '#17202B',
    muted: '#627084', empty: '#E9EDF2',
    levels: ['#E9EDF2', '#D5E1EA', '#AFC6D7', '#769CB7', '#E1141A'],
    accent: '#C8131A'
  }
};

const esc = value => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const text = (x, y, value, size, color, extra = '') =>
  '<text x="' + x + '" y="' + y + '" font-family="JetBrains Mono,ui-monospace,monospace" font-size="' +
  size + '" fill="' + color + '" ' + extra + '>' + esc(value) + '</text>';

const label = (x, y, value, t) =>
  text(x, y, value, 12, t.muted, 'letter-spacing="1.5"');

const rect = (x, y, w, h, fill, stroke, radius = 14) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
  '" rx="' + radius + '" fill="' + fill + '" stroke="' + stroke + '"/>';

const square = (x, y, size, fill, delay = 0) =>
  '<rect class="sq" x="' + x + '" y="' + y + '" width="' + size + '" height="' + size +
  '" rx="2" fill="' + fill + '" style="animation-delay:' + delay.toFixed(2) + 's"/>';

function svg(width, height, t, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>
    @keyframes appear { 0%,5% { opacity:0; transform:scale(.65) } 24%,78% { opacity:1; transform:scale(1) } 100% { opacity:.9; transform:scale(.96) } }
    @keyframes sweep { 0%,18% { opacity:0; transform:translateX(-800px) } 48%,72% { opacity:.3 } 100% { opacity:0; transform:translateX(800px) } }
    .sq { transform-box:fill-box; transform-origin:center; animation:appear 10s ease-in-out infinite; }
    .shine { animation:sweep 9s ease-in-out infinite; }
    text { font-family:'JetBrains Mono',ui-monospace,monospace; }
    @media (prefers-reduced-motion:reduce) {
      .sq,.shine { animation:none!important; opacity:1!important; transform:none!important; }
    }
  </style>
  <rect width="${width}" height="${height}" rx="22" fill="${t.bg}"/>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="21" fill="none" stroke="${t.border}" stroke-width="2"/>
  ${body}
</svg>`;
}

async function save(name, themeName, body, width, height) {
  const t = themes[themeName];
  await writeFile(path.join(out, name + '-' + themeName + '.svg'), svg(width, height, t, body));
}

const photoPath = path.join(here, cfg.photo || 'avatar.jpg');
const pixels = await sharp(photoPath).rotate()
  .resize(40, 40, { fit: 'cover', position: 'attention' })
  .greyscale().raw().toBuffer();

const mosaic = Array.from(pixels, value =>
  value < 38 ? 0 : value < 74 ? 1 : value < 108 ? 2 : value < 145 ? 3 : 4
);

for (const themeName of ['dark', 'light']) {
  const t = themes[themeName];

  // Hero: the uploaded gym photograph becomes an actual 40 × 40 contribution-square mosaic.
  const hero = [rect(28, 28, 360, 360, t.panel, t.border, 18)];
  for (let i = 0; i < 1600; i++) {
    const x = 58 + (i % 40) * 7.2;
    const y = 58 + Math.floor(i / 40) * 7.2;
    hero.push(square(x, y, 5.6, t.levels[mosaic[i]], ((i % 40) + Math.floor(i / 40)) * .012));
  }
  hero.push(label(440, 82, '01 / PROFILE', t));
  hero.push(text(440, 150, cfg.displayName.toUpperCase(), 40, t.text, 'font-weight="700" letter-spacing="2"'));
  hero.push(text(440, 205, cfg.role, 18, t.muted));
  hero.push(text(440, 245, cfg.location + '  /  ' + cfg.tagline, 14, t.accent));
  hero.push(rect(440, 286, 590, 58, t.panel, t.border, 10));
  hero.push(text(466, 322, 'BUILD  ·  INSPECT  ·  TEST  ·  DOCUMENT', 15, t.text));
  hero.push(text(440, 378, 'LINUX SYSTEMS  /  SECURITY TOOLING  /  AI INTEGRATION', 11, t.muted));
  await save('header', themeName, hero.join(''), 1280, 420);

  const about = [label(36, 40, '02 / CURRENT LOG', t)];
  cfg.about.forEach((item, i) => {
    const y = 86 + i * 34;
    about.push(text(42, y, i === 0 ? '●' : '│', 14, t.accent));
    about.push(text(72, y, item.message, 14, t.text));
    about.push(text(1160, y, item.date, 11, t.muted, 'text-anchor="end"'));
  });
  about.push(text(42, 205, 'Small, tested steps. Useful things shipped.', 12, t.muted));
  await save('about', themeName, about.join(''), 1280, 230);

  const stack = [label(32, 32, '03 / TOOLS & TECHNOLOGIES', t)];
  cfg.stack.forEach((item, i) => {
    const x = 30 + (i % 8) * 153;
    const y = 52 + Math.floor(i / 8) * 76;
    stack.push(rect(x, y, 140, 62, t.panel, t.border, 10));
    stack.push(text(x + 14, y + 38, item.name.toUpperCase(), 11, t.text));
    stack.push(square(x + 118, y + 12, 8, t.accent, i * .05));
  });
  await save('stack', themeName, stack.join(''), 1280, 220);

  const statItems = [
    ['COMMITS', data.stats?.commits],
    ['PULL REQUESTS', data.stats?.pullRequests],
    ['ISSUES', data.stats?.issues],
    ['STARS', data.stats?.stars],
    ['REPOSITORIES', data.stats?.repositories]
  ];
  const stats = [label(30, 38, '04 / GITHUB OUTPUT', t)];
  if (sample) stats.push(text(600, 38, 'LIVE DATA PENDING FIRST FETCH', 9, t.accent, 'text-anchor="end"'));
  statItems.forEach(([name, value], i) => {
    const x = 28 + i * 119;
    const shown = Number.isFinite(Number(value)) && value !== undefined ? Number(value).toLocaleString('en-US') : '—';
    stats.push(text(x, 104, shown, 25, t.text, 'font-weight="700"'));
    stats.push(text(x, 130, name, 9, t.muted));
    for (let j = 0; j < 5; j++) stats.push(square(x + j * 12, 176 - j * 7, 7, t.levels[(i + j) % 5], (i * 5 + j) * .04));
  });
  await save('stats', themeName, stats.join(''), 630, 220);

  const languages = (data.languages || []).slice(0, 6);
  const langBody = [label(28, 38, '05 / LANGUAGE MIX', t)];
  if (sample) langBody.push(text(600, 38, 'SAMPLE / PENDING', 9, t.accent, 'text-anchor="end"'));
  const proportions = languages.map(x => Math.max(0, Number(x.percent) || 0));
  const squares = [];
  for (let i = 0; i < 100; i++) {
    const pct = (i + .5) * 100 / 100;
    let sum = 0, selected = -1;
    for (let j = 0; j < proportions.length; j++) {
      sum += proportions[j];
      if (pct <= sum) { selected = j; break; }
    }
    squares.push(selected);
  }
  for (let i = 0; i < 100; i++) {
    const idx = squares[i];
    const fill = idx < 0 ? t.empty : (languages[idx]?.color || t.accent);
    langBody.push(square(30 + (i % 10) * 24, 58 + Math.floor(i / 10) * 20, 16, fill, i * .006));
  }
  languages.forEach((item, i) => {
    const x = 30 + (i % 2) * 280;
    const y = 280 + Math.floor(i / 2) * 0;
    langBody.push(text(x, y, item.name + '  ' + Math.round(item.percent) + '%', 11, t.text));
  });
  await save('languages', themeName, langBody.join(''), 630, 310);

  const streak = [label(30, 38, '06 / CONTRIBUTION CALENDAR', t)];
  if (sample) streak.push(text(1240, 38, 'SAMPLE / PENDING', 10, t.accent, 'text-anchor="end"'));
  const days = data.days || [];
  for (let i = 0; i < 364; i++) {
    const count = Number(days[i]?.contributionCount || 0);
    const level = count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4;
    streak.push(square(32 + (i % 52) * 22.5, 64 + Math.floor(i / 52) * 22, 15, t.levels[level], i * .002));
  }
  const s = data.stats || {};
  streak.push(text(32, 244,
    'TOTAL ' + (s.contributions ?? '—') + '     CURRENT STREAK ' + (s.currentStreak ?? '—') + 'd     LONGEST ' + (s.longestStreak ?? '—') + 'd',
    13, t.text));
  await save('streak', themeName, streak.join(''), 1280, 280);

  await save('projects-heading', themeName,
    label(36, 40, '07 / SELECTED PROJECTS', t) +
    text(36, 78, 'Things I am building, testing and refining.', 20, t.text),
    1280, 100
  );

  for (let i = 0; i < cfg.projects.length; i++) {
    const p = cfg.projects[i];
    const body = [
      label(30, 36, 'PROJECT / 0' + (i + 1), t),
      text(30, 82, p.name, 24, t.text, 'font-weight="700"'),
      text(30, 113, (p.language || '').toUpperCase(), 10, t.accent),
      text(30, 151, p.description.slice(0, 80), 12, t.muted),
      text(30, 184, (p.tags || []).join('  /  '), 9, t.text)
    ];
    await save('project-' + (i + 1), themeName, body.join(''), 630, 220);
  }

  for (let i = 0; i < cfg.links.length; i++) {
    const link = cfg.links[i];
    const body = rect(10, 10, 266, 76, t.panel, t.border, 12) +
      label(28, 40, link.name.toUpperCase(), t) +
      text(28, 66, link.label, 10, t.text);
    await save('link-' + (i + 1), themeName, body, 286, 96);
  }

  const footer = [
    label(34, 36, '08 / END OF LOG', t),
    text(34, 82, '$ git push origin main', 17, t.text)
  ];
  for (let i = 0; i < 70; i++) footer.push(square(390 + i * 11, 58, 7, t.levels[Math.min(4, Math.floor(i / 14))], i * .01));
  footer.push(text(1235, 111, 'Everything up-to-date', 12, t.muted, 'text-anchor="end"'));
  await save('footer', themeName, footer.join(''), 1280, 145);
}

console.log('Rendered all light and dark profile cards for @' + cfg.username + '.');
