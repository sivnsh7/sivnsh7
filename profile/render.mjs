// Zero-dependency animated contribution-square card renderer.
// Reads profile/config.json, profile/mosaic.json, profile/data/github.json
// Writes profile/cards/*-{dark,light}.svg and regenerates README.md
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const cfg = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const mosaic = JSON.parse(await readFile(path.join(here, 'mosaic.json'), 'utf8'));
let data = { sample: true, stats: {}, languages: [], days: [] };
try { data = JSON.parse(await readFile(path.join(here, 'data/github.json'), 'utf8')); } catch {}
const live = data.sample === false;
await mkdir(path.join(here, 'cards'), { recursive: true });

const themes = {
  dark: { bg:'#0B0D12', panel:'#111722', border:'#293241', text:'#EEF2F7', muted:'#93A3B8', empty:'#192231',
    levels:['#192231','#33242E','#6E2430','#A81B28','#E1141A'], accent:'#FF3B47', mosaic:['#160B10','#4A0E16','#8F1220','#D81E2C','#FF5A5F'] },
  light:{ bg:'#F6F3EE', panel:'#FFFFFF', border:'#E2DAD0', text:'#1B1614', muted:'#6E6259', empty:'#EDE6DC',
    levels:['#EDE6DC','#EBC9C4','#DE938B','#C94A4A','#B30F18'], accent:'#B30F18', mosaic:['#F3E2DE','#E8A49C','#D95F57','#B81E2A','#7A0C16'] }
};
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const T = (x,y,s,size,fill,extra='') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const L = (x,y,s,t) => T(x,y,s,12,t.muted,'letter-spacing="2"');
const R = (x,y,w,h,t,r=14) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${t.panel}" stroke="${t.border}"/>`;
const SQ = (x,y,s,fill,d=0) => `<rect class="sq" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${s}" height="${s}" rx="2" fill="${fill}" style="animation-delay:${d.toFixed(2)}s"/>`;
function svg(w,h,t,body){
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">\n<style>\n@keyframes pop{0%,4%{opacity:.15;transform:scale(.55)}22%,80%{opacity:1;transform:scale(1)}96%,100%{opacity:.85;transform:scale(.94)}}\n@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}\n.sq{transform-box:fill-box;transform-origin:center;animation:pop 9s ease-in-out infinite}\n.rise{animation:rise .8s ease both}\ntext{font-family:ui-monospace,'JetBrains Mono',Menlo,Consolas,monospace}\n@media (prefers-reduced-motion:reduce){.sq,.rise{animation:none!important;opacity:1!important;transform:none!important}}\n</style>\n<rect width="${w}" height="${h}" rx="22" fill="${t.bg}"/><rect x="1" y="1" width="${w-2}" height="${h-2}" rx="21" fill="none" stroke="${t.border}" stroke-width="2"/>\n${body}\n</svg>\n`;
}
// v2 filenames: bust GitHub camo/app image cache that kept serving the
// pre-redesign cards under the old URLs.
const save = async (name,theme,body,w,h) =>
  writeFile(path.join(here,'cards',`${name}-${theme}-v2.svg`), svg(w,h,themes[theme],body));

// 5x7 pixel font for the square-spelled handle
const FONT = {
 S:['01110','10001','10000','01110','00001','10001','01110'],
 H:['10001','10001','10001','11111','10001','10001','10001'],
 I:['01110','00100','00100','00100','00100','00100','01110'],
 V:['10001','10001','10001','10001','10001','01010','00100'],
 N:['10001','11001','10101','10011','10001','10001','10001'],
 '7':['11111','00001','00010','00100','01000','01000','01000'],
 A:['01110','10001','10001','11111','10001','10001','10001']
};
function squareWord(word,x,y,cell,t){
  let out='',cx=x;
  for(const ch of word){
    const g=FONT[ch]; if(!g){cx+=cell*3;continue;}
    g.forEach((row,ry)=>[...row].forEach((b,rx)=>{
      out+=SQ(cx+rx*(cell+2),y+ry*(cell+2),cell,b==='1'?t.accent:t.levels[1],(cx/90+ry*.06+rx*.03));
    }));
    cx+=6*(cell+2);
  }
  return out;
}

for(const theme of ['dark','light']){
  const t=themes[theme];
  // HEADER — 40x40 photo mosaic + square-spelled handle
  let b=R(28,28,364,364,t,18);
  b+=`<rect x="44" y="44" width="332" height="332" rx="14" fill="${theme==='dark'?'#0A0608':'#FFF8F4'}" stroke="${t.accent}" stroke-width="2.5"/>`;
  mosaic.levels.forEach((lv,i)=>{
    b+=SQ(52+(i%40)*7.9,52+Math.floor(i/40)*7.9,6.7,t.mosaic[lv],((i%40)+Math.floor(i/40))*.014);
  });
  b+=L(440,84,'01 / PROFILE',t);
  b+=squareWord(cfg.handle,440,104,11,t);
  b+=T(440,232,cfg.displayName,30,t.text,'font-weight="700" letter-spacing="3"');
  cfg.role.forEach((r,i)=>{ b+=T(440,272+i*30,r,18,t.muted); });
  b+=R(440,318,600,52,t,10)+T(464,351,cfg.tagline,15,t.accent,'letter-spacing="1"');
  await save('header',theme,b,1280,420);

  // ABOUT — git log
  b=L(36,42,'02 / GIT LOG — ABOUT',t);
  b+=`<line x1="52" y1="66" x2="52" y2="196" stroke="${t.border}" stroke-width="2"/>`;
  cfg.about.forEach(([m,d],i)=>{
    const y=88+i*36;
    b+=`<circle cx="52" cy="${y-5}" r="6" fill="${i?t.levels[3]:t.accent}"/>`;
    b+=T(80,y,m,16,t.text)+T(1240,y,d,12,t.muted,'text-anchor="end"');
  });
  await save('about',theme,b,1280,232);

  // STACK — flipping tiles (rise animation, staggered)
  b=L(32,38,'03 / STACK',t);
  cfg.stack.forEach((s,i)=>{
    const x=30+(i%8)*153,y=56+Math.floor(i/8)*78;
    b+=`<g class="rise" style="animation-delay:${(i*.07).toFixed(2)}s">${R(x,y,140,62,t,10)}${SQ(x+14,y+14,10,t.accent,i*.05)}${T(x+14,y+48,s.toUpperCase(),12,t.text)}</g>`;
  });
  await save('stack',theme,b,1280,226);

  // STATS — towers
  const items=[['COMMITS',data.stats?.commits],['PULL REQ',data.stats?.pullRequests],['ISSUES',data.stats?.issues],['STARS',data.stats?.stars],['REPOS',data.stats?.repositories]];
  b=L(30,38,'04 / GITHUB OUTPUT',t);
  if(!live)b+=T(600,38,'PENDING FIRST FETCH',9,t.accent,'text-anchor="end"');
  const max=Math.max(1,...items.map(([,v])=>Number(v)||0));
  items.forEach(([n,v],i)=>{
    const x=34+i*118, shown=(v===undefined||v===null)?'—':Number(v).toLocaleString('en-US');
    const blocks=Math.max(1,Math.round(Math.sqrt((Number(v)||0)/max)*7));
    for(let j=0;j<blocks;j++)b+=SQ(x+8,196-j*13,10,t.levels[Math.min(4,1+Math.floor(j/2))],(i*7+j)*.05);
    b+=T(x,222,shown,24,t.text,'font-weight="700"')+T(x,244,n,10,t.muted);
  });
  await save('stats',theme,b,630,262);

  // LANGUAGES — 100 squares = 100%
  const langs=(data.languages||[]).slice(0,5);
  b=L(28,38,'05 / LANGUAGE MIX',t);
  if(!live)b+=T(600,38,'PENDING FIRST FETCH',9,t.accent,'text-anchor="end"');
  let acc=0; const owner=[];
  langs.forEach((l,i)=>{ const n=Math.round(l.percent); for(let k=0;k<n&&owner.length<100;k++)owner.push(i); acc+=n; });
  while(owner.length<100)owner.push(-1);
  owner.forEach((o,i)=>{
    b+=SQ(30+(i%20)*28.6,56+Math.floor(i/20)*28,21,o<0?t.empty:(langs[o].color||t.accent),i*.008);
  });
  langs.forEach((l,i)=>{
    const x=30+(i%3)*200,y=224+Math.floor(i/3)*24;
    b+=SQ(x,y-11,11,l.color||t.accent)+T(x+20,y,`${l.name} ${l.percent.toFixed(1)}%`,12,t.text);
  });
  await save('languages',theme,b,630,262);

  // STREAK — year calendar, longest streak accents via level 4
  b=L(30,40,'06 / CONTRIBUTIONS — LAST 12 MONTHS',t);
  if(!live)b+=T(1246,40,'PENDING FIRST FETCH',10,t.accent,'text-anchor="end"');
  const days=(data.days||[]).slice(-364);
  for(let i=0;i<364;i++){
    const d=days[i]; const lv=d?(d.level??(d.contributionCount?Math.min(4,1+Math.floor(d.contributionCount/3)):0)):0;
    b+=SQ(34+(i%52)*23.4,62+Math.floor(i/52)*23,16,t.levels[lv],i*.003);
  }
  const s=data.stats||{};
  b+=T(34,252,`TOTAL ${s.contributions??'—'}    CURRENT STREAK ${s.currentStreak??'—'}d    LONGEST ${s.longestStreak??'—'}d`,14,t.text);
  await save('streak',theme,b,1280,282);

  // PROJECTS
  b=L(36,42,'07 / SELECTED PROJECTS',t)+T(36,82,'Things I am building, testing and refining.',20,t.text);
  await save('projects-heading',theme,b,1280,108);
  for(let i=0;i<cfg.projects.length;i++){
    const p=cfg.projects[i];
    b=L(30,38,`PROJECT / 0${i+1}`,t)
      +T(30,86,p.name,27,t.text,'font-weight="700"')
      +T(30,114,p.lang,11,t.accent,'letter-spacing="1"');
    p.desc.forEach((d,j)=>{ b+=T(30,150+j*24,d,14,t.muted); });
    b+=T(30,216,p.tags,10,t.text,'letter-spacing="1"');
    for(let j=0;j<8;j++)b+=SQ(512+j*13,26,8,t.levels[(i+j)%5],j*.06);
    await save(`project-${i+1}`,theme,b,630,240);
  }

  // LINKS
  for(let i=0;i<cfg.links.length;i++){
    const l=cfg.links[i];
    b=R(8,8,270,80,t,12)+SQ(26,26,12,t.accent,i*.08)
      +T(50,40,l.name.toUpperCase(),15,t.text,'font-weight="700" letter-spacing="1"')
      +T(26,68,l.label,10,t.muted,'letter-spacing="1"');
    await save(`link-${i+1}`,theme,b,286,96);
  }

  // FOOTER
  b=L(34,38,'08 / END OF LOG',t)+T(34,86,'$ git push origin main',17,t.text);
  for(let i=0;i<64;i++)b+=SQ(400+i*13,64,9,t.levels[Math.min(4,Math.floor(i/13))],i*.012);
  b+=T(1246,122,'Everything up-to-date.',12,t.muted,'text-anchor="end"');
  await save('footer',theme,b,1280,148);
}

// README with theme-aware <picture> cards
const pic=(name,alt,w='100%')=>`  <picture>\n    <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark-v2.svg" />\n    <img src="profile/cards/${name}-light-v2.svg" width="${w}" alt="${alt}" />\n  </picture>`;
const readme=`<!-- Generated by profile/render.mjs — edit profile/config.json, then run: node profile/render.mjs -->
${pic('header','SHIVANSH (SIVNSH7) — AI gateways, Linux systems, automation. Sent back double-biceps photo as-is, rendered as red pixels in a 40x40 square box.')}
${pic('about','Git log style about card.')}
${pic('stack','Stack tiles.')}
<table><tr><td width="50%" valign="top">
${pic('stats','GitHub commits, pull requests, issues, stars and repositories.')}
</td><td width="50%" valign="top">
${pic('languages','Language mix as 100 squares; each square is 1 percent.')}
</td></tr></table>
${pic('streak','Contribution calendar and streaks.')}
${pic('projects-heading','Selected projects.')}
<table>
<tr><td width="50%" valign="top"><a href="${cfg.projects[0].url}">${pic('project-1',cfg.projects[0].name)}</a></td>
<td width="50%" valign="top"><a href="${cfg.projects[1].url}">${pic('project-2',cfg.projects[1].name)}</a></td></tr>
<tr><td width="50%" valign="top"><a href="${cfg.projects[2].url}">${pic('project-3',cfg.projects[2].name)}</a></td>
<td width="50%" valign="top"><a href="${cfg.projects[3].url}">${pic('project-4',cfg.projects[3].name)}</a></td></tr>
</table>
<p align="center">${cfg.links.map((l,i)=>`<a href="${l.url}">${pic(`link-${i+1}`,l.name,'23%')}</a>`).join(' ')}</p>
${pic('footer','git push origin main — Everything up-to-date.')}
<p align="center"><sub>${cfg.tagline} · <a href="https://github.com/${cfg.username}">@${cfg.username}</a></sub></p>
`;
await writeFile(path.join(root,'README.md'),readme);
console.log(`Rendered ${live?'live':'pending-data'} dark+light cards + README for @${cfg.username}.`);
