# Monish’s guide to Whiteout

**Team Heisenet · Monish R and Jenin John S**

The game and server are in this public repository. Both run on a laptop. You can develop, test and open a pull request with your own GitHub account. No hosting credentials or Unity project are required.

## Get the latest build

New checkout, from a folder where you want the project to live

```sh
git clone https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project.git
cd AWSxWinterHacks_Game_Project
```

Existing checkout with the team's repo as `origin`, after saving any local changes

```sh
git switch main
git pull --ff-only origin main
```

Use [Node.js 24 LTS](https://nodejs.org/en/download) and npm. Run these in the folder containing `package.json`. Internet access is needed for the first install and the verified pose model.

```sh
npm ci
npm test
npm run build
npm start
```

Open [the local game](http://127.0.0.1:4173/) in Chrome with a landscape viewport. The Node server runs the game, matchmaking and AWS Cedar. On Windows, `Play Whiteout.cmd` builds and runs locally too. Stop with Ctrl+C. Rebuild after frontend changes.

## Contribute without account access

1. [Fork this repo](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/fork) under your own GitHub username. Keep the checkout above and add the fork as a second remote once. Replace `YOUR-USERNAME` below.
2. Create a branch, make your changes and review the diff. Stage only the files you meant to change.
3. Push to your fork and open a pull request against `Jenin-John3/AWSxWinterHacks_Game_Project` on `main`. If you already have write access, you can push the branch to `origin` instead.

```sh
git remote add mine https://github.com/YOUR-USERNAME/AWSxWinterHacks_Game_Project.git
git switch -c monish/hosting
# Edit, then run the tests.
npm test
git status --short
git add -p
git diff --cached
git commit -m "Describe the change"
git push -u mine HEAD
```

`git add -p` offers changes to tracked files. Add individual new files by name. Keep private video, builds, SSH keys, environment files and provider credentials out of commits. [GitHub's fork guide](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo)

## Pick up the hosting work

| You can do this independently | What you need |
| --- | --- |
| Check the complete game locally | The commands above |
| Test a practice-only preview on Vercel | [Import your fork](https://vercel.com/new) in your own project. Keep the default root and leave `WHITEOUT_MATCH_URL` empty. |
| Test AR Royale | Run npm run test:ground for 50 local clients and npm run test:royale for two simulated phone browsers after building. |
| Check AR Royale, camera duels, arena and reconnect with separate web and match servers | Chrome, FFmpeg and `npm run test:split`. Uses a virtual camera and local ports. |
| Enable a public Vercel link for two phones | Give the AWS owner the production Vercel origin. The owner configures the match server and returns its public HTTPS origin. Put that in `WHITEOUT_MATCH_URL` for Production and redeploy. [Full setup](hosting.md) |

Only the two **public HTTPS addresses** need to pass between teammates. A game URL gives player access. Neither teammate needs the other's cloud console, access keys, CLI session or administrator role.

## Where to work

| Area | Files |
| --- | --- |
| Game UI, camera and rendering | [src](../src), [index.html](../index.html) |
| AR Royale | [Lobby](../src/royale.js), [targets](../src/ground.js), [match rules](../server/ground.js) and [room host](../server/ground-host.js) |
| Shared arena simulation and map | [src/arena](../src/arena) |
| Match rules, Cedar and sockets | [server](../server), [tests](../tests) |
| Vercel and AWS | [vercel.json](../vercel.json), [site.js](../scripts/site.js), [lightsail.js](../scripts/lightsail.js) |
| Submission and credits | [Write-up](submission.md), [audio](audio.md) |

Before publishing, [verify the release and generate a QR](hosting.md#6-verify-before-sharing-a-link) with `npm run verify:release -- <https://game> <https://matches>`, then test the production address on two real phones. Refresh the video QR code and the submission link after the final host is chosen.
