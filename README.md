# Whiteout

**Team Heisenet · Monish R and Jenin John S**

Winter Hacks 2026 · Bharat Builds Tour · AWS open-source track

[**Monish’s quick start**](docs/monish.md) · [AWS and Vercel setup](docs/hosting.md) · [Field manual and map](public/how-to-play/index.html) · [Project write-up](docs/submission.md)

![Whiteout by Team Heisenet, a winter first-person game for phones](public/share.jpg)

**AR Royale** puts 2–50 friends in a private match on their phones. Survive a shared snowstorm, spot named virtual opponents through the camera and use one thermal pulse for 4.7 seconds of clear vision and 1.25 seconds of protection.

## Play in landscape

| Who's playing | Start here | How to play |
| --- | --- | --- |
| 2–50 nearby players | **AR Royale** | Host solo or teams. Join with the eight-character code or QR. On each phone, allow camera and location, pick a team if enabled and tap **Ready**. The host starts the match. |
| Solo survival | **Solo AR** | Allow the camera, turn or swipe to aim and clear waves of virtual bots. Play locally without GPS. |
| Just you, online | **Global arena** | Join Spiti Relay without a room code, camera, or sign-up. Move with the stick, drag to look, hold the trigger to fire. Tap the clock to see who's live. |
| 2–4 friends in view | **Create duel** and **Join code** | Choose the size under Player ID and share a six-character code or QR. Enable the camera and tap **Ready**. For 3–4 players, tap a highlighted torso to assign its name. |
| Just you, offline | **Loadout** → **Practise offline with bots** | Open the game online once and let it cache. Reopen on the same device and browser. The map, weapons and opponents run locally. |
| Trying the controls | **Firing range** or **Camera practice** | Tap moving targets without a camera, or practise tracking a consenting partner on one phone. These two modes use the online referee. |

### How a 50-player round works

1. The host creates an invite-only room. Each phone gets a room-specific player ID, unique nickname and private reconnect token. Both Glacier and Ember need players in team mode. Switching teams resets readiness. Seats lock when the host starts.
2. Enable the host’s location first. Other phones must be within 500 m of that starting point. Only fixes accurate to 40 m or better count. The server shares approximate relative positions on a five-metre grid with active participants. Tap the radar to see names and distances. Tracks stop on elimination.
3. The camera shows named **virtual** avatars. The map represents approximate positions. Overlapping bearings are spread into distinct aim points, and under 10 m the game assigns a stable virtual direction. Turn or swipe to line up a target, then hold fire. Nobody needs to move or wear a tag.
4. For every shot the server checks the player, sequence, timing, ammo, aim against the target layout, allegiance and shield. Six unblocked hits eliminate a player. Only the final hit awards a kill. The defeated player sees their name and killer, loses access to the live map and can follow standings. Last player or team alive wins.
5. Keep the same tab open to resume a dropped connection within 25 seconds. A 20-second-old GPS fix disables shooting and removes the marker. After 45 seconds without a fix, the player forfeits. Leaving also forfeits. Multiple survivors on opposing sides when the room reaches 30 minutes mean a draw.

[Field test and example round](docs/ar-royale.md) · [Room rules](server/ground.js) · [WebSocket host](server/ground-host.js) · [Shared target projection](src/ground.js) · [Client](src/royale.js) · [Rendering](src/ground-view.js)

### Other modes

**Camera duels** last 90 seconds or until someone scores three eliminations. All players get the same 24-round rifle. Six unblocked torso hits score an elimination. Stay still in a clear private space, play only with a willing partner and keep bystanders out of frame. Use only your phones. Open the link directly in Safari or Chrome if an in-app browser cannot use the camera.

**Global arena** supports up to eight players in a match. Bots keep the map playable and give up seats to people. Select the Kestrel 24, Lynx 36 or Summit 8 in **Loadout**. A storm rolls in after ten seconds and repeats every eighteen. Hold the orange ring at the relay for 2.5× faster pulse recharge. Watch for footprints before the next storm covers them. Reach 12 eliminations first or lead at 2 minutes 30 seconds.

Switch firing hand, aim sensitivity, motion effects, audio, haptics or battery saver from settings. On a computer, use WASD to move, drag or use the arrows to look, Space to fire, E to aim, R to reload and Q for pulse. Escape opens the menu.

## See AWS Cedar referee a shot

The [Winter Hacks brief](https://www.wemakedevs.org/aws/winter) lists [Cedar](https://github.com/cedar-policy/cedar) as an AWS open-source project. Whiteout runs the actual Cedar 4.16.0 WebAssembly engine on the match server. Cedar also runs locally without an AWS account. The [hosting guide](docs/hosting.md) covers the AWS Lightsail package, an optional Vercel frontend and which parts still need deployment.

1. Start a camera duel. Have one player use **Pulse** as the other fires on target.
2. Finish the round. Expand **AWS Cedar** on the results screen.
3. Find the blocked shot. **Fire → Allow** consumes ammunition. **Tag → Deny** leaves health unchanged. The explicit protection rule takes precedence over the scoring permit.

[Policies](server/referee.cedar) · [Server-side decision and audit code](server/referee.js) · [Public arena adapter](server/arena.js) · [Local engine version](http://127.0.0.1:4173/health)

The server derives the seat, time, weapon state and protection window. The arena calculates motion, cover and intersections on the server. Each human player’s online weapon actions pass through Cedar. Bots and offline practice use local game rules.

### Camera and trust

In AR Royale, consent enables the camera and browser geolocation. Coordinates are rounded on the device to 1/20,000 of a degree. The server uses an in-memory room origin to convert them to offsets. Active phones receive offsets during play, never the origin. The game stops sending positions and stops camera tracks on elimination, exit or match end. Play only with trusted people in a clear private space. A player who knows their own location may infer others’ approximate locations.

The server checks the submitted angles against its own virtual layout. Phones can misreport location or aim. There is no face recognition, physical line-of-sight check or guarantee that a virtual marker lines up with a person.

Camera duels and camera practice use MediaPipe for local pose estimation and send an on-target flag and optional target ID. This relies on fair play. The two-player duel rejects ambiguous torsos. Larger duels require manual name assignment. The red silhouette marks a detected body. Group matches and battery saver use an approximate outline based on visible joints. Thermal pulse changes the highlight temporarily. Camera frames, landmarks and masks stay on the device. The game never requests a microphone. Only AR Royale requests location. Preferences and game files can be stored locally. See the [field manual](public/how-to-play/index.html).

## Build and test

Use Node.js 24 LTS and npm. The build downloads the pinned Pose Landmarker Lite model and checks its SHA-256. The standalone Node server serves compiled assets, the health endpoint and WebSocket rooms.

```sh
npm ci
npm test
npm run build
npm start
```

Open [the local game](http://127.0.0.1:4173/). Use HTTPS on physical phones for camera and location. Run the compiled game and its matching WebSocket server together. [Monish’s quick start](docs/monish.md) covers pulling, contributing and testing without any cloud account.

For live editing, use `npm run dev` and open the address printed by Vite. It serves the game UI, health check and all three WebSocket routes on the same local port. Production and offline checks use the compiled build.

## Host the game

| Goal | Command | Result |
| --- | --- | --- |
| Play or develop locally | `npm run build` then `npm start` | Full game and server on loopback |
| Preview on Vercel | `npm run build:vercel` | Static output in `dist`. Without a match URL it runs local bot practice. |
| Serve the full game on AWS | `npm run aws:prepare -- <static-IPv4>` | A local ZIP for a single Ubuntu Lightsail instance |
| Use a Vercel URL with AWS rooms | `npm run aws:prepare -- <static-IPv4> <https://public-site>` | A ZIP that also accepts the chosen frontend. Set `WHITEOUT_MATCH_URL` on Vercel to the AWS HTTPS origin. |

The commands above do not provision infrastructure. Follow the [setup, cost and verification guide](docs/hosting.md) before publishing. A Git push by itself does not migrate the game. The initial demo stays independent while a new address is being prepared.

### Browser checks

Install Chrome and FFmpeg to reproduce the browser checks after a build.

```sh
npm run test:ground
npm run test:royale
npm run test:duel
npm run test:arena
npm run test:offline
npm run test:reconnect
npm run test:split
```

The ground test uses 50 local WebSockets with synthetic coordinates. The Royale browser test uses two simulated cameras and GPS fixes to check teams, the map, rendering, elimination and media shutdown. Browser tests use isolated Chromium contexts. The camera test turns a [MediaPipe sample photograph](https://storage.googleapis.com/mediapipe-assets/pose.jpg) into a local virtual camera, runs the real detector, checks the shield, victory, rematch and camera shutdown, and inspects outgoing messages. The arena test checks two connected players, touch, firing, horizontal play and no camera access. The offline test disconnects the browser and plays with bots. The reconnect test drops both players mid-duel for 13 seconds and verifies the same match resumes. The split test builds a practice preview, then runs the game with the frontend and match server on separate ports. For individual browser checks, set `WHITEOUT_URL` to a deployment you control and `WHITEOUT_MATCH_URL` to the match origin when separate. Browser checks do not establish behaviour on physical phones.

## Build history and credits

GitHub recorded the empty repository at 07:59:09 IST on 17 December 2026. It had no branches or commits when cloned. The event opened at 08:00 IST. The [first commit](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/67ec0c9) records the original idea at 08:12:52 IST. [Cedar policy work](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/7cc5810) followed, then [Whiteout’s camera duel](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/add871d), [pose tracking](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/aa152af) and [Spiti Relay](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/9f4cf94). The history documents development milestones. It cannot establish the exact minute work began.

**Team Heisenet · Monish R and Jenin John S** created Whiteout for Winter Hacks 2026. We used OpenAI Codex extensively for implementation, testing, artwork integration, deployment and demo editing. OpenAI ImageGen generated original key art, environment imagery and the demo’s clearly labelled synthetic camera fixtures. The game uses a [custom Blender operator](art/operator.py), Three.js, MediaPipe, Cedar, Lucide, node-qrcode, ws, Barlow Condensed and Space Grotesk. [Audio sources and edits](docs/audio.md) · [Third-party notices](public/licenses.txt) · [Event rules](https://www.wemakedevs.org/aws/winter/rules)
