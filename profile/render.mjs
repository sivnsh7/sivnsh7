import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as icons from 'simple-icons';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'cards');
const cfg = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
await mkdir(out, { recursive: true });
let data = { sample: true, stats: {}, languages: [], days: [] };
try { data = JSON.parse(await readFile(path.join(here, 'data', 'github.json'), 'utf8')); } catch {}
const sample = data.sample !== false;
const themes = {
  dark: { bg:'#140A0B', panel:'#1B0D0F', border:'#2E1A1C', text:'#FBF3EC', muted:'#A98F8B', empty:'#24100F', grid:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'], accent:'#FF5A5E' },
  light: { bg:'#FBF3EC', panel:'#FFF9F5', border:'#EAD3CC', text:'#1E0B0C', muted:'#7A5E5A', empty:'#F1E2DD', grid:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'], accent:'#E1141A' }
};
const esc = v => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const tx = (x,y,s,size,color,extra='') => '<text x="'+x+'" y="'+y+'" font-family="JetBrains Mono,ui-monospace,monospace" font-size="'+size+'" fill="'+color+'" '+extra+'>'+esc(s)+'</text>';
const label = (x,y,s,t) => tx(x,y,s,12,t.muted,'letter-spacing="1.5"');
const sq = (x,y,w,h,color,delay=0) => '<rect class="sq" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+color+'" style="animation-delay:'+delay+'s"/>';
function svg(w,h,t,body) {
  return '<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img"><style>@keyframes pop{0%,4%{opacity:0;transform:scale(.55)}20%,78%{opacity:1;transform:scale(1)}92%,100%{opacity:0;transform:scale(.8)}}.sq{transform-box:fill-box;transform-origin:center;animation:pop 12s ease-in-out infinite}text{font-family:"JetBrains Mono",ui-monospace,monospace}@media(prefers-reduced-motion:reduce){.sq{animation:none!important;opacity:1!important;transform:none!important}}</style><rect width="'+w+'" height="'+h+'" rx="22" fill="'+t.bg+'"/><rect x="1" y="1" width="'+(w-2)+'" height="'+(h-2)+'" rx="21" fill="none" stroke="'+t.border+'" stroke-width="2"/>'+body+'</svg>';
}
async function save(name,t,w,h,body) {
  const theme = t === themes.dark ? 'dark' : 'light';
  await writeFile(path.join(out,name+'-'+theme+'.svg'),svg(w,h,t,body));
}
const glyph = {
  S:['01111','10000','10000','01110','00001','00001','11110'],
  H:['10001','10001','10001','11111','10001','10001','10001'],
  I:['11111','00100','00100','00100','00100','00100','11111'],
  V:['10001','10001','10001','10001','01010','01010','00100'],
  A:['01110','10001','10001','11111','10001','10001','10001'],
  N:['10001','11001','10101','10011','10001','10001','10001']
};
const photo = await sharp(path.join(here,cfg.photo || 'avatar.jpg')).rotate().resize(40,40,{fit:'cover',position:'attention'}).greyscale().raw().toBuffer();
const pixels = Array.from(photo,v => v < 38 ? -1 : v < 74 ? 0 : v < 108 ? 1 : v < 145 ? 2 : 3);
for (const t of [themes.dark,themes.light]) {
  const head = ['<rect x="30" y="30" width="360" height="360" rx="18" fill="'+t.panel+'" stroke="'+t.border+'"/>'];
  for (let i=0;i<1600;i++) {
    const v=pixels[i];
    if (v>=0) head.push(sq(64+(i%40)*7,64+Math.floor(i/40)*7,5,t.grid[Math.min(4,v)],(i%40+Math.floor(i/40))*.008));
  }
  head.push(label(470,88,'01 / PROFILE',t));
  let col=0;
  for (const ch of cfg.displayName.toUpperCase()) {
    const g=glyph[ch];
    if (!g) continue;
    for (let r=0;r<7;r++) for (let c=0;c<5;c++) if(g[r][c]==='1') head.push(sq(470+(col+c)*12,125+r*12,9,t.accent,(col+c+r)*.012));
    col+=6;
  }
  head.push(tx(470,250,cfg.role,19,t.text));
  head.push(tx(470,286,cfg.location+'  ·  '+cfg.tagline,13,t.muted));
  head.push(label(470,340,'BUILD / INSPECT / TEST / DOCUMENT',t));
  await save('header',t,1280,420,head.join(''));

  const about=['$ git log --oneline --graph'].concat(cfg.about.map((a,i)=>(i===0?'*':'|')+' '+a.message+'  ·  '+a.date));
  await save('about',t,1280,220,[label(36,42,'02 / ABOUT',t),...about.map((s,i)=>tx(54,82+i*30,s,15,i===0?t.accent:t.text))].join(''));

  const stack=[label(32,32,'TOOLS / STACK',t)];
  cfg.stack.forEach((item,i)=>{
    const x=32+(i%8)*154, y=45+Math.floor(i/8)*76, slug=item.icon || '';
    const icon=icons['si'+slug.charAt(0).toUpperCase()+slug.slice(1)];
    stack.push('<rect x="'+x+'" y="'+y+'" width="140" height="62" rx="10" fill="'+t.panel+'" stroke="'+t.border+'"/>');
    if(icon) stack.push('<path d="'+icon.path+'" transform="translate('+(x+16)+' '+(y+15)+') scale(1.25)" fill="'+t.accent+'"/>');
    stack.push(tx(x+48,y+38,item.name,12,t.text));
  });
  await save('stack',t,1280,220,stack.join(''));

  const stats=[['COMMITS',data.stats?.commits],['PULL REQUESTS',data.stats?.pullRequests],['ISSUES',data.stats?.issues],['STARS',data.stats?.stars],['REPOS',data.stats?.repositories]];
  const statBody=[label(32,42,'03 / GITHUB OUTPUT',t)];
  if(sample) statBody.push(tx(592,42,'SAMPLE DATA / PENDING FETCH',10,t.accent,'text-anchor="end"'));
  stats.forEach(([name,value],i)=>{
    const x=36+i*116,shown=Number.isFinite(value)?value:'—';
    statBody.push(tx(x,95,String(shown),22,t.text),label(x,119,name,t));
    const bars=Number.isFinite(value)?Math.max(2,Math.min(8,Math.ceil(Math.log10(value+1)*2))):2;
    for(let j=0;j<bars;j++) statBody.push(sq(x+j*11,170-j*12,8,t.grid[Math.min(4,j)],(i*bars+j)*.03));
  });
  await save('stats',t,630,230,statBody.join(''));

  const langs=(data.languages||[]).slice(0,6),langBody=[label(32,42,'04 / LANGUAGE MIX',t)];
  if(sample) langBody.push(tx(592,42,'SAMPLE',10,t.accent,'text-anchor="end"'));
  const counts=langs.map(x=>Math.round(x.percent||0));
  while(counts.length<6) counts.push(0);
  let seq=[];
  counts.forEach((n,i)=>{for(let j=0;j<n;j++)seq.push(i);});
  while(seq.length<100)seq.push(-1);
  seq=seq.slice(0,100);
  for(let i=0;i<100;i++){
    const idx=seq[i],color=idx<0?t.empty:(langs[idx]?.color||t.accent);
    langBody.push(sq(34+(i%10)*23,62+Math.floor(i/10)*19,15,15,color,i*.008));
  }
  langs.forEach((l,i)=>langBody.push(tx(32+(i%2)*280,282+Math.floor(i/2)*0,l.name+' '+Math.round(l.percent)+'%',11,t.text)));
  await save('languages',t,630,310,langBody.join(''));

  const streak=[label(32,42,'05 / CONTRIBUTION STREAK',t)];
  if(sample) streak.push(tx(1242,42,'SAMPLE DATA',10,t.accent,'text-anchor="end"'));
  const days=data.days||[];
  for(let i=0;i<364;i++){
    const d=days[i],count=d?.contributionCount||0;
    const shade=count===0?0:count<3?1:count<6?2:count<10?3:4;
    streak.push(sq(34+(i%52)*22,68+Math.floor(i/52)*22,15,15,t.grid[shade],i*.002));
  }
  const m=data.stats||{};
  streak.push(tx(34,245,'CONTRIBUTIONS '+(m.contributions??'—')+'    CURRENT '+(m.currentStreak??'—')+'d    LONGEST '+(m.longestStreak??'—')+'d',13,t.text));
  await save('streak',t,1280,280,streak.join(''));

  await save('projects-heading',t,1280,105,[label(38,42,'06 / SELECTED PROJECTS',t),tx(38,78,'Things I am building, testing and refining.',21,t.text)].join(''));
  for(let i=0;i<cfg.projects.length;i++){
    const p=cfg.projects[i],body=[label(34,42,'PROJECT / 0'+(i+1),t),tx(34,84,p.name,24,t.text),tx(34,119,(p.language||'').toUpperCase(),11,t.accent),tx(34,154,p.description.slice(0,75),12,t.muted),tx(34,184,p.tags.join('  ·  '),10,t.text)];
    await save('project-'+(i+1),t,630,220,body.join(''));
  }
  for(let i=0;i<cfg.links.length;i++){
    const l=cfg.links[i],body=['<rect x="12" y="12" width="262" height="72" rx="14" fill="'+t.panel+'" stroke="'+t.border+'"/>',label(30,42,l.name.toUpperCase(),t),tx(30,66,l.label,10,t.text)];
    await save('link-'+(i+1),t,286,96,body.join(''));
  }
  const footer=[label(38,38,'09 / END OF LOG',t),tx(38,84,'$ git push origin main',19,t.text)];
  for(let i=0;i<80;i++) footer.push(sq(410+i*9,64,6,6,t.grid[Math.min(4,Math.floor(i/16))],i*.01));
  footer.push(tx(1196,111,'Everything up-to-date',14,t.muted,'text-anchor="end"'));
  await save('footer',t,1280,150,footer.join(''));
}
console.log('Rendered '+cfg.username+' profile cards in light and dark themes.');
