# Whiteout

**Team Heisenet · Monish R and Jenin John S**

Winter Hacks 2026 · Bharat Builds Tour · AWS open-source track

[**Play Whiteout**](https://whiteout-heisenet.campusdrop-fft26.workers.dev/) · [Field manual and map](https://whiteout-heisenet.campusdrop-fft26.workers.dev/how-to-play/) · [Project write-up](docs/submission.md) · [Hosting](docs/hosting.md)

[![Whiteout by Team Heisenet, a winter first-person game for phones](public/share.jpg)](https://whiteout-heisenet.campusdrop-fft26.workers.dev/)

What if a blizzard hit both phones in the middle of a duel? In Whiteout you have one thermal pulse. Use it to see through the snow, or save it to block an incoming burst. You get 4.7 seconds of clear vision and just 1.25 seconds of protection.

## Try it in portrait

| Who's playing | Start here | How to play |
| --- | --- | --- |
| Just you, online | **Global arena** | Join Spiti Relay without a room code, camera, or sign-up. Move with the stick, drag to look, hold the trigger to fire. Tap the clock to see who's live. |
| Two friends together | **Create duel** and **Join code** | Use the invite QR or the six-character code. On both phones, enable the camera, frame your partner’s shoulders and waist, then tap **Ready**. Aim by turning the phone. |
| Just you, offline | **Loadout** → **Practise offline with bots** | Open the game online once and let it cache. Reopen on the same device and browser. The map, weapons and opponents run locally. |
| Trying the controls | **Firing range** or **Solo camera** | Tap moving targets without a camera, or practise tracking a consenting partner on one phone. These two modes use the online referee. |

**Camera duels** last 90 seconds or until someone scores three eliminations. Both players get the same 24-round rifle. Six unblocked torso hits score an elimination. Stay still in a clear private space, play only with a willing partner and keep bystanders out of frame. Use only your phones. Open the link directly in Safari or Chrome if an in-app browser cannot use the camera.

**Global arena** supports up to eight players in a match. Bots keep the map playable and give up seats to people. Select the Kestrel 24, Lynx 36 or Summit 8 in **Loadout**. A storm rolls in after ten seconds and repeats every eighteen. Hold the orange ring at the relay for 2.5× faster pulse recharge. Watch for footprints before the next storm covers them. Reach 12 eliminations first or lead at 2 minutes 30 seconds.

Switch firing hand, aim sensitivity, motion effects, audio, haptics or battery saver from settings. On a computer, use WASD to move, drag or use the arrows to look, Space to fire, E to aim, R to reload and Q for pulse. Escape opens the menu.

## See AWS Cedar referee a shot

The [Winter Hacks brief](https://www.wemakedevs.org/aws/winter) lists [Cedar](https://github.com/cedar-policy/cedar) as an AWS open-source project. Whiteout runs the actual Cedar 4.16.0 WebAssembly engine on the match server. The published site uses Cloudflare Workers and Durable Objects for hosting. No AWS account or AWS cloud spend is needed to play.

1. Start a camera duel. Have one player use **Pulse** as the other fires on target.
2. Finish the round. Expand **AWS Cedar** on the results screen.
3. Find the blocked shot. **Fire → Allow** consumes ammunition. **Tag → Deny** leaves health unchanged. The explicit protection rule takes precedence over the scoring permit.

[Policies](server/referee.cedar) · [Server-side decision and audit code](server/referee.js) · [Public arena adapter](server/arena.js) · [Live engine version](https://whiteout-heisenet.campusdrop-fft26.workers.dev/health)

The server derives the seat, time, weapon state and protection window. The arena calculates motion, cover and intersections on the server. Each human player’s online weapon actions pass through Cedar. Bots and offline practice use local game rules.

### Camera and trust

Google MediaPipe locates shoulders and hips on the device. During a pulse, supported devices colour the foreground silhouette. Battery saver uses lighter torso brackets. This is a game effect. No actual temperature is measured. Multiple valid torsos or stale tracking prevent a positive hit reading.

Whiteout sends an on-target boolean with a camera shot. It does not send camera frames, body landmarks or a mask. It requests no microphone or GPS access. The match server cannot independently verify a phone’s pose estimate, so camera play relies on fair play between friends. Keep the room code private. The game stores preferences and cached assets on your device. Hosting providers can receive ordinary connection information. [Privacy details](https://whiteout-heisenet.campusdrop-fft26.workers.dev/how-to-play/#privacy)

## Build and test

Use Node.js 22.18+ and npm. The build downloads the pinned Pose Landmarker Lite model and checks its SHA-256. The standalone Node server serves compiled assets, the health endpoint and WebSocket rooms.

```sh
npm ci
npm test
npm run build
npm start
```

Open [the local game](http://127.0.0.1:4173/). Use the public HTTPS link for phone cameras. [Hosting notes](docs/hosting.md) cover the optional development tunnel, the free-tier limits and the standalone server.

Install Chrome and FFmpeg to reproduce the browser checks after a build.

```sh
npm run test:duel
npm run test:arena
npm run test:offline
npm run test:reconnect
```

These tests use isolated Chromium contexts. The camera test turns a [MediaPipe sample photograph](https://storage.googleapis.com/mediapipe-assets/pose.jpg) into a local virtual camera, runs the real detector, checks the shield, victory, rematch and camera shutdown, and inspects outgoing messages. The arena test checks two connected players, touch, firing, portrait lock and no camera access. The offline test disconnects the browser and plays with bots. The reconnect test drops both players mid-duel for 13 seconds and verifies the same match resumes. Set `WHITEOUT_URL` to a deployment you control to exercise that release. Browser checks do not establish behaviour on physical phones.

## Build history and credits

GitHub recorded the empty repository at 07:59:09 IST on 17 December 2026. It had no branches or commits when cloned. The event opened at 08:00 IST. The [first commit](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/67ec0c9) records the original idea at 08:12:52 IST. [Cedar policy work](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/7cc5810) followed, then [Whiteout’s camera duel](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/add871d), [pose tracking](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/aa152af) and [Spiti Relay](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/9f4cf94). The history documents development milestones. It cannot establish the exact minute work began.

**Team Heisenet · Monish R and Jenin John S** created Whiteout for Winter Hacks 2026. We used OpenAI Codex extensively for implementation, testing, artwork integration, deployment and demo editing. OpenAI ImageGen generated original key art, environment imagery and the demo’s clearly labelled synthetic camera fixtures. The game uses a [custom Blender operator](art/operator.py), Three.js, MediaPipe, Cedar, Lucide, node-qrcode, ws, Barlow Condensed and Space Grotesk. [Audio sources and edits](docs/audio.md) · [Third-party notices](public/licenses.txt) · [Event rules](https://www.wemakedevs.org/aws/winter/rules)
