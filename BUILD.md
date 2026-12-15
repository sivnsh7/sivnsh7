# sivnsh7 contribution-square profile

The profile README is composed of theme-aware animated SVG cards, rendered from a small Node.js project. The supplied gym photo is stored as a 40×40 grayscale JPEG mosaic source at `profile/avatar.jpg`; the full-resolution original photo is not stored in this repository.

## Update profile details

Edit `profile/config.json` to change the display name, role, location, about messages, tools, selected repositories, and social links. Replace `profile/avatar.jpg` to change the image used in the square mosaic.

## Build locally

Requirements: Node.js 22 or newer, npm, and access to the npm registry.

```bash
npm install
npm run fetch
npm run build
npm run preview
```

Open `http://localhost:4173/preview/` to inspect the cards in light and dark themes. `npm install` creates `package-lock.json`; commit it so CI uses the same resolved dependency tree.

For a local data fetch, set `GITHUB_TOKEN` to a token that can read the public profile data. Without a token, the fetch script exits cleanly and the affected cards retain pending/sample labels instead of inventing values.

## Automated refresh

`.github/workflows/profile-cards.yml` rebuilds the cards when profile source files change, on a daily schedule, or when manually dispatched from the Actions tab. It uses the repository's built-in `GITHUB_TOKEN` with `contents: write`, and commits only changed generated cards, README, and lockfile.

If the workflow can render but cannot push generated files, check **Settings → Actions → General → Workflow permissions** and allow read/write access for the built-in token.

## Data accuracy

- Contribution and streak values come from the trailing 365-day GitHub contribution calendar.
- Repository stars and language byte totals use the first 100 owned, public, non-fork repositories returned by GitHub.
- Language percentages are derived from those public repository byte totals; they do not represent time spent coding.
- Before the first successful fetch, data cards show pending/sample labels and em dashes.
- The four selected project cards are Router7, Thahro PMS, OSIANT, and Blink; edit `profile/config.json` to change them.
