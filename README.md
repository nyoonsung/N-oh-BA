# N-oh-BA — Full Court Arcade

A 2.5D pixel-art, 3-on-3 arcade basketball game built with Vite, vanilla TypeScript and the Canvas 2D API. No external art or sound files are required.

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
| Shift | Turbo sprint |
| Z | Pass on offense / attempt a steal on defense |
| X / Space | Shoot or dunk on offense / jump and contest on defense |
| C | Switch the controlled home-team player |
| Touch buttons | On-screen movement pad, turbo, pass/steal, shoot/block and switch controls on touch displays |

## Match rules and systems

- Three players per side, with red home kits and blue away kits.
- Two 2-minute quarters, a 24-second shot clock, side switch at the quarter break, and buzzer-shot resolution.
- Arc-based ball motion in X/Y/Z, rim and backboard contacts, loose-ball recovery, rebounds, possession changes and inbound restarts.
- Alley-oop opportunities, dunk attempts, blocks, steals, assists, player box scores and an MVP calculation.
- Three consecutive made shots activate On Fire, with a visible flame effect and an ability boost.
- A fixed 60 Hz simulation step, pixel-sharp rendering, depth sorting, particle effects, hit-stop and camera shake.
- Procedural 8-bit sound effects generated with the Web Audio API.

## Roster

src/players.ts contains 100 player profiles: 20 each at PG, SG, SF, PF and C. Each profile stores uniform number, skin tone, height and body width, hair, beard, accessories and speed / three-point / dunk / defense ratings. A runtime integrity assertion checks the roster counts.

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
