import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(path.join(dir, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set; keeping pending/sample values.');
  process.exit(0);
}

const to = new Date();
const from = new Date(to.getTime() - 365 * 86400000);
const query = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){totalCommitContributions totalPullRequestContributions totalIssueContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionCount weekday}}}} repositories(first:100,ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false){totalCount nodes{stargazerCount languages(first:20){edges{size node{name color}}}}}}}`;
const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': `${config.username}-profile-cards` },
  body: JSON.stringify({ query, variables: { login: config.username, from: from.toISOString(), to: to.toISOString() } })
});
if (!response.ok) throw new Error(`GitHub GraphQL failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
const payload = await response.json();
if (payload.errors?.length) throw new Error(payload.errors.map(x => x.message).join('; '));
const user = payload.data?.user;
if (!user) throw new Error(`GitHub user not found: ${config.username}`);
const cc = user.contributionsCollection;
const lang = new Map();
const colors = new Map();
let stars = 0;
for (const repo of user.repositories.nodes ?? []) {
  stars += repo.stargazerCount ?? 0;
  for (const edge of repo.languages?.edges ?? []) {
    const name = edge.node.name;
    lang.set(name, (lang.get(name) ?? 0) + edge.size);
    if (edge.node.color) colors.set(name, edge.node.color);
  }
}
const bytes = [...lang.values()].reduce((a, b) => a + b, 0);
const languages = [...lang].map(([name, size]) => ({ name, size, percent: bytes ? size / bytes * 100 : 0, color: colors.get(name) ?? '#E1141A' })).sort((a, b) => b.size - a.size);
const days = cc.contributionCalendar.weeks.flatMap(w => w.contributionDays);
let longestStreak = 0, run = 0;
for (const d of days) { run = d.contributionCount ? run + 1 : 0; longestStreak = Math.max(longestStreak, run); }
let currentStreak = 0;
for (const d of [...days].reverse()) { if (!d.contributionCount) break; currentStreak++; }
const data = {
  username: config.username, fetchedAt: new Date().toISOString(), sample: false,
  stats: { commits: cc.totalCommitContributions, pullRequests: cc.totalPullRequestContributions, issues: cc.totalIssueContributions, stars, repositories: user.repositories.totalCount, contributions: cc.contributionCalendar.totalContributions, currentStreak, longestStreak },
  languages, days
};
await mkdir(path.join(dir, 'data'), { recursive: true });
await writeFile(path.join(dir, 'data', 'github.json'), JSON.stringify(data, null, 2) + '\n');
console.log(`Fetched ${data.stats.contributions} contributions for @${config.username}.`);
