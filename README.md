# N-oh-BA — Full Court Arcade

A 2.5D pixel-art, 3-on-3 arcade basketball game built with Vite, vanilla TypeScript and the Canvas 2D API. No external art or sound files are required — every sprite is generated procedurally.

## Run locally

Requirements: Node.js 20 or newer.

    git clone https://github.com/nyoonsung/N-oh-BA.git
    cd N-oh-BA
    npm install
    npm run dev

Open the local URL printed by Vite (normally http://localhost:5173).

## Production build

    npm run typecheck
    npm run build
    npm run preview

The production bundle is generated in the dist/ directory.

## Controls

| Input | Action |
| --- | --- |
| Arrow keys / WASD | Move the controlled player |
| Shift | Turbo sprint (uses stamina) |
| Z | Pass (hold a direction to pick the receiver) / reach in for a steal on defense |
| X / Space (hold → release) | Jump shot: hold to rise, release when the meter reaches the green band at the top |
| X near the rim | Layup or dunk (dunk range depends on the player's dunk rating) |
| X on defense | Jump to block or contest |
| C | Switch to the teammate closest to the ball (on defense this also happens automatically) |
| Esc / P | Pause / resume |

## iPad and touch screens

Touch devices (iPad, Android tablets, phones) are detected automatically and get a dedicated layout:

- A match fills the whole screen. In portrait the court sits on top and the pad below it; in landscape the pad floats over the court's bottom corners so the court stays as large as possible.
- Left thumb: an analog joystick that moves in any direction. Push it past the outer ring to sprint.
- Right thumb: Shoot (hold, release on the green band), Pass (towards the joystick direction), Sprint and Switch. On defense the buttons turn into Block and Steal.
- The Pause button (or Esc / P on a keyboard) pauses the match; switching apps or locking the iPad pauses it automatically.
- With a Magic Keyboard or any hardware keyboard, the on-screen pad hides as soon as you press a game key and comes back on the next touch.
- "Full screen" hides the Safari bars on iPad. For the best result, use Safari's Share → Add to Home Screen: the game then launches full screen like an app.
- Pinch zoom, double-tap zoom, page bounce and long-press menus are disabled while a match is on screen.

## Match rules and systems

- 3 on 3, red home kits vs. blue away kits, two 2-minute halves with a side switch and a 1-minute overtime on ties.
- 24-second shot clock, out-of-bounds and baseline inbounds after every score. On an inbound the nearest teammate comes back to take a short pass, and the pass tracks the receiver so it isn't turned over. Press Z to throw it in early.
- On defense, control automatically moves to the teammate closest to the ball (or to where an opponent's pass is headed).
- Real 3D ball physics: a torus-shaped rim, a backboard you can bank off, ground bounces and rolling. Made shots fall through the net; misses rattle off the rim and turn into live rebounds.
- Shot timing meter (perfect / green / orange / late), contest penalties from nearby and airborne defenders, two- and three-point zones that match the painted lines.
- Jump shots release from the top of the jump, so defenders can block them; dunks are a short flight to the rim and can be rejected.
- Alley-oops, blocks, steals, interceptions, rebounds, assists, box score and MVP.
- Three straight scores put a team On Fire.
- Man-to-man CPU defense with help-side rotation, spacing and cuts on offense, rebound positioning and smarter pass selection.
- Player-to-player collision so bodies no longer stack.

## Online PVP netcode

Online matches use rollback netcode, the approach fighting games and large online sports games use:

- Your own input is simulated immediately (two 60 Hz frames ≈ 33 ms of input delay), never after a network round trip.
- The opponent's input is predicted (their last stick and shot-button state is held). When the room's confirmed frames arrive, the game rewinds to the last confirmed state and replays, so both screens stay identical.
- Both players follow the room clock, so a device hiccup is made up instead of drifting the match further behind.
- Corrections are blended over about 70 ms instead of teleporting players; replayed frames don't repeat sound effects; a final buzzer only ends the match once the room has confirmed it.
- If the opponent goes silent for more than 0.5 s (30 frames), the match waits for them.

The rollback core is src/pvp-rollback.ts. `npm run test:pvp-rollback` plays a full scripted match between two simulated clients over good, mobile and bad networks and checks both end bit-identical to a lockstep reference (add `--compare` to the script to print the previous model's numbers).

## Pixel art

All art is generated in code — no image files. Every player is built from rounded analytic shapes (ellipses, capsules, rounded boxes) with surface normals, then lit with four hue-shifted tones per material, contact shadows, colored inner contour lines and a colored outer outline. Each player has front, back and side views (the side view mirrors for left/right) with idle, run, dribble, shoot, release, dunk, block, pass and defensive-stance frames. The view is rendered at 640×360 and scaled up crisply, with a camera that follows the play.

## Gold and player draws

- A new save starts with five protected starter players: 노윤성 (SF), 김대현 (SG), 권기석 (C), 한유민 (PG) and 김태완 (PG). The initial lineup uses the first three; the other two can be selected from the roster.
- Every finished match pays gold: win 100, draw 60, loss 40 (demo mode pays nothing).
- One draw costs 100G. Ten draws cost 1,000G and return all ten results together. Tier odds are common 50%, rare 30%, epic 15% and legend 5%; within each tier, every eligible player is equally likely. Rarity is determined from position-weighted ratings with small career-recognition adjustments.
- Drawing a player you already own refunds 30G per duplicate, including duplicates within the same ten-draw batch.
- Guest progress is saved in that browser's localStorage. When signed in on the Cloudflare Workers version, gold, owned players, draw count, lineup and league career are saved to the account.
- The CPU away team is selected from the 400-player collectible roster.

Starter profiles live in STARTER_PLAYERS in src/players.ts; the economy and save logic is in src/progress.ts.

## Roster

src/players.ts contains 400 collectible player profiles: 80 each at PG, SG, SF, PF and C, plus five protected starter profiles (405 players total). Each profile stores uniform number, skin tone, height and body width, hair, beard, accessories and speed / three-point / dunk / defense ratings. Runtime integrity checks validate roster counts, unique IDs and names, and profile ranges.

## GitHub Pages deployment

The repository includes .github/workflows/deploy.yml. To deploy:

1. Open Settings → Pages in the GitHub repository.
2. Set Build and deployment → Source to GitHub Actions.
3. Push to main (or run the workflow manually from the Actions tab).

The workflow installs dependencies, type-checks and builds the Vite project, then publishes dist/ to GitHub Pages. The Vite production base path is configured for /N-oh-BA/.

For a local change followed by a GitHub push:

    git add .
    git commit -m "Update N-oh-BA"
    git push origin main

The Pages workflow starts automatically after the push. The first deployment requires the repository Pages source to be set to **GitHub Actions** once in Settings → Pages. The workflow cannot create a Pages site until that repository-level setting has been enabled.

## Cloudflare Workers deployment (accounts)

Logging in, account saves (gold, owned players, lineup), server-side draws and match rewards run on Cloudflare Workers. worker/index.ts serves the built game and the /api routes; all account data lives in one SQLite-backed Durable Object, so no database has to be created by hand.

Workers & Pages → Create → Import a repository → nyoonsung/N-oh-BA, then:

- Project name: n-oh-ba (must match "name" in wrangler.jsonc)
- Build command: npm run build:cf
- Deploy command: npx wrangler deploy

Every push to main redeploys. Local test: npm run dev:cf (http://localhost:8787).

Guests can still play without an account (progress stays in the browser). GitHub Pages has no server, so it keeps serving the guest-only game. Passwords are stored as salted PBKDF2-SHA256 hashes.

## Cloudflare Pages deployment

The same repository can also be deployed on Cloudflare Pages (Workers & Pages → Create → Pages → Connect to Git):

- Production branch: main
- Build command: npm run build
- Build output directory: dist
- Environment variable: NODE_VERSION = 22

Cloudflare sets CF_PAGES=1 during the build, and vite.config.ts then serves the game from the domain root instead of /N-oh-BA/. Saves (gold, owned players) live in each site's own browser storage, so the GitHub Pages and Cloudflare addresses do not share progress.

