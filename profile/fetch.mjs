// Fetch PUBLIC GitHub numbers only via GraphQL (Actions provides GITHUB_TOKEN).
// Repositories are filtered privacy:PUBLIC; private/restricted contributions are subtracted, never named or counted.
// Without a token, keeps existing profile/data/github.json untouched.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(await readFile(path.join(dir, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN; keeping existing data.'); process.exit(0); }
const to = new Date(), from = new Date(to - 365 * 86400000);
const query = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){
 contributionsCollection(from:$from,to:$to){restrictedContributionsCount totalCommitContributions totalPullRequestContributions
 totalIssueContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}
 repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){totalCount
 nodes{stargazerCount languages(first:20){edges{size node{name color}}}}}}}`;
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': `${cfg.username}-profile-cards` },
  body: JSON.stringify({ query, variables: { login: cfg.username, from: from.toISOString(), to: to.toISOString() } })
});
if (!res.ok) throw new Error(`GraphQL ${res.status}: ${(await res.text()).slice(0, 400)}`);
const payload = await res.json();
if (payload.errors?.length) throw new Error(payload.errors.map(e => e.message).join('; '));
const user = payload.data.user, cc = user.contributionsCollection;
const lang = new Map(), colors = new Map(); let stars = 0;
for (const repo of user.repositories.nodes ?? []) {
  stars += repo.stargazerCount ?? 0;
  for (const e of repo.languages?.edges ?? []) {
    lang.set(e.node.name, (lang.get(e.node.name) ?? 0) + e.size);
    if (e.node.color) colors.set(e.node.name, e.node.color);
  }
}
const bytes = [...lang.values()].reduce((a, b) => a + b, 0);
const languages = [...lang].map(([name, size]) => ({
  name, size, percent: bytes ? size / bytes * 100 : 0, color: colors.get(name) ?? '#E1141A'
})).sort((a, b) => b.size - a.size);
const days = cc.contributionCalendar.weeks.flatMap(w => w.contributionDays)
  .map(d => ({ date: d.date, contributionCount: d.contributionCount,
    level: d.contributionCount === 0 ? 0 : d.contributionCount < 3 ? 1 : d.contributionCount < 6 ? 2 : d.contributionCount < 10 ? 3 : 4 }));
let longestStreak = 0, run = 0;
for (const d of days) { run = d.contributionCount ? run + 1 : 0; longestStreak = Math.max(longestStreak, run); }
let currentStreak = 0;
for (const d of [...days].reverse()) { if (!d.contributionCount) break; currentStreak++; }
const data = { username: cfg.username, fetchedAt: new Date().toISOString(), sample: false,
  stats: { commits: cc.totalCommitContributions, pullRequests: cc.totalPullRequestContributions,
    issues: cc.totalIssueContributions, stars, repositories: user.repositories.totalCount,
    contributions: Math.max(0, cc.contributionCalendar.totalContributions - (cc.restrictedContributionsCount||0)), currentStreak, longestStreak },
  languages, days };
await mkdir(path.join(dir, 'data'), { recursive: true });
await writeFile(path.join(dir, 'data/github.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`Fetched ${data.stats.contributions} contributions for @${cfg.username}.`);
