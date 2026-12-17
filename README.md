# WHITEOUT

**Team Heisenet · Monish R & Jenin John S**  
Winter Hacks 2026 · Bharat Builds Tour

Two friends, two phones and a winter skirmish anywhere in India. Whiteout is a first-person camera game for players in the same space. You line up virtual rifle shots by moving your phone. A storm rolls in every 18 seconds. Spend your thermal pulse to see through the snow or save it for the short window when it also stops incoming hits.

![Whiteout winter artwork](public/whiteout.webp)

## Play

1. One player selects **Create duel**. The second scans the QR code or enters the six-character room code on their phone.
2. Both players allow their cameras, frame each other from shoulder to waist and tap **Ready**. Use a private open space, stay in place, and play only with a willing partner. No props needed.
3. Center the reticle on the torso, hold **Fire**, and tap **Aim** to zoom. There are 24 rounds per magazine. **Pulse** highlights a tracked torso for 4.7 seconds, guards for 1.25 seconds and recharges in 14 seconds.
4. First to three eliminations wins, or the lead after 90 seconds. Six hits eliminate a player. A tie is a draw. Open the AWS Cedar decisions on the results screen to inspect recent calls.

**Firing range** works without a camera. Tap moving targets or use the mouse. **Solo camera** uses one phone with a willing practice partner. Keyboard shortcuts are Space to fire, E for sights, R to reload, Q for pulse and Escape for the menu.

## Run locally

Use Node.js 22.18+ and npm. From a fresh checkout:

```sh
npm ci
npm test
npm run build
npm start
```

Visit http://127.0.0.1:4173 on the host. The production build fetches the pinned Pose Landmarker Lite file and verifies its SHA-256. The game server serves only compiled files plus /health and the /match socket. Phone cameras require a secure origin. For two phones, forward the loopback port through a trusted HTTPS reverse proxy with WebSocket support that preserves Host. Share that URL with both phones. Do not expose your working directory or development server.

### Free two-phone test link

On Windows, double-click **Play Whiteout.cmd** to build and start sharing. On other systems, after the build run `npm run phone` with OpenSSH Client installed. It starts a loopback-only game server on a random port, then requests a temporary public HTTPS link from Pinggy. The terminal shows a QR code. Use **Enter site** in the browser. Keep the terminal open and the PC awake. The test link lasts about one hour. Stop it with Ctrl+C. Run the command again for a new link. This opens a public tunnel, so anyone with the URL can access the compiled game. The address may contain the host's IP. Do not use that temporary link in the final submission.

### Reproduce the camera test

Install Chrome and FFmpeg. After building, run `npm run test:duel`. Playwright gives two isolated Chrome sessions a local virtual camera made from Google's [MediaPipe test photograph](https://storage.googleapis.com/mediapipe-assets/pose.jpg). The test exercises joining by invitation, target lock, defense, scoring, the Cedar decision list, rematch and camera shutdown. The test fixture stays in the ignored `.local` folder. It is not part of the published game. Physical phone checks are still useful for Safari, autofocus and touch ergonomics.

## AWS integration

Every mode uses the [AWS open-source Cedar engine](https://github.com/cedar-policy/cedar) listed in the [event brief](https://www.wemakedevs.org/aws/winter). The WebSocket server maps each connection to a seat, calculates state using server time, then evaluates [referee.cedar](server/referee.cedar) through Cedar WebAssembly. Only authorized actions can change match state. A forbid policy overrides scoring during a shield or respawn. No AWS credentials, paid service or cloud subscription are required.

MediaPipe runs on the player's device. Frames and landmarks stay there. The referee receives commands and an on-target boolean, never camera images, microphone audio, GPS positions or face identities. It checks ammo, timing, membership and defense, but cannot independently verify the client's pose reading. This is a game for friends, not cheat-proof competitive play. A room code is an invitation, so keep it private. The server expires rooms after 30 minutes or a disconnect of more than 25 seconds.

## Development log

- 17 December 2026, 07:59:09 IST — GitHub recorded creation of an empty repository. It had no branches or commits when cloned.
- 17 December 2026, after the 08:00 IST opening — Team Heisenet began this new project. The first commit records the original snowball concept. The team subsequently chose a winter rifle duel and renamed it Whiteout. See the Git history for implementation milestones.

[Winter Hacks brief](https://www.wemakedevs.org/aws/winter) · [Rules](https://www.wemakedevs.org/aws/winter/rules)

### Credits

Team Heisenet · Monish R and Jenin John S. Development and testing assisted by OpenAI Codex. Key art and range backdrop generated for this project with OpenAI ImageGen. [Recording sources and edits](docs/audio.md) · [Third-party license notices](public/licenses.txt). Browser rendering uses Three.js, on-device detection uses Google MediaPipe, networking uses ws, QR codes use node-qrcode, interface icons use Lucide, and local fonts are Barlow Condensed and Space Grotesk via Fontsource.
