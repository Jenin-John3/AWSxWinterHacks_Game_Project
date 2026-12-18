# Security review · Android playtest 1.3.0

**Winter Akhada · Team Heisenet · Jenin John S and Monish R · 18 December 2026**

The main threats for a private game between friends are an uninvited member, a modified client claiming a result, a lost player connection, and exposure of a player's camera or room details. This review covers code inspection, local tests, private rooms created for testing, and the signed APK. It is a team review. No independent security audit or large-scale load test has taken place.

[Data handling](PRIVACY.md) · [Test results](TESTING.md) · [Decision flow](ARCHITECTURE.md)

## Trust and access

| Boundary | Control | Evidence |
| --- | --- | --- |
| Invitation | Seven cryptographically random characters drawn from 32 symbols give 35 bits of space. The server generates the code when a host opens a room. | [Code and token generation](../Relay/identity.mjs) and [request routing](../Relay/worker.mjs) |
| Seat | The server binds a connection to its role. A separate random 24-byte token authenticates a returning fighter. It is delivered privately to that fighter, kept in memory and absent from shared match snapshots. Spectators get no recovery token. | [Room admission](../Relay/room.mjs) and [client transport](../Game/Assets/Brrcade/Match/MatchLink.cs) |
| Transport | The shipped client uses WSS with platform certificate validation. It sends the room code in a request header. The service checks the route, method, upgrade and invitation syntax, rejects query parameters and browser Origin headers on the play endpoint, and overwrites internal routing fields. | [Worker](../Relay/worker.mjs) · [Android settings](../Game/Assets/Editor/BuildGame.cs) |
| Authorization | Server state supplies the principal, corner and context for nine Cedar policies. Missing permission and evaluation errors default to denial. The room checks start conditions, gear, recovery and rematches. | [Cedar policies](../Relay/permissions.mjs) · [policy tests](../Relay/test/room.test.mjs) |
| Outcome | The server accepts bounded stick axes and action requests with increasing sequence numbers. It calculates hits, movement, energy, time and the winner. UI anticipation is local. Practice results cannot enter online rooms. | [Room processing](../Relay/room.mjs) · [combat](../Game/Assets/Plugins/Android/Akhada.cpp) |
| Camera | AR starts on request. The room receives five relative measurements. The game does not transmit images, raw tracking data or the camera pose to its server. A member can choose 3D. | [Tabletop](../Game/Assets/Brrcade/AR/Tabletop.cs) · [layout](../Game/Assets/Brrcade/AR/TableFrame.cs) · [platform privacy](PRIVACY.md) |

A room code is a bearer invitation. A friend with the code can take the empty guest slot or spectate. Sharing it in a public stream removes that privacy. The game has no public directory. Keep invitations off public screenshots, logs and stream overlays. Leave the room and create a new one if the code leaks.

## Limits and recovery

- The [edge limiter](../Relay/cloudflare.config.ts) is configured for 50 upgrade attempts per IP in a 60-second window. This is a provider-managed limit and can affect players on one campus network. The room accepts up to 12 spectators. Pending handshakes have a separate total occupancy cap.
- The room waits seven seconds for the first message and removes an unresponsive member after eight seconds without inbound activity. Messages must be text of at most 640 JavaScript string units. The sender has 55 initial credits, refilling at 35 messages per second. Repeated or stale inputs are ignored or cleared. A spectator can increment the cheer counter once per 1.3 seconds.
- Spectators choose a snowball target by corner. The server uses the authenticated role and its own clock, position, protection and stamina state. It shares a seven-second throw cooldown and a twelve-second limit per target across the whole room. Fighters cannot throw, snow cannot remove health and a crowd cannot stack freezing time. [Tests](../Relay/test/winter.test.mjs) cover the closing bell, blocked hits, chai, invalid targets and repeated attacks.
- During play a disconnected fighter freezes the round. Each fighter has 25 seconds of total absence per round. An expired seat can lead to a forfeit. Leaving the waiting room explicitly releases a guest seat immediately. A replacement player cannot join a running fight.
- Rooms stop after 30 minutes. A deployment, process loss or service interruption can end a room sooner. Although the provider supplies persistent storage primitives, this game keeps the bout in memory.
- Basic timing and validation limit simple cheating. Someone running a modified client could automate legal moves, delay their own packets or intentionally disconnect. Device integrity, identity verification, ranking, moderation and denial-of-service resilience remain future work.

## Checks performed

1. A fresh public clone compiled the desktop simulator and the room WASM. All 37 Node tests passed. The room tests covered role and seat abuse, untrusted fields, replayed sequence numbers, oversized data, bad layouts, rate limits, recovery, spectator capacity and expiry. The relay's locked npm dependency audit returned zero known vulnerabilities at review time. This snapshot does not cover Unity, the Android OS, hosting infrastructure or undisclosed issues.
2. The live integration run verified a blocked spectator control action, a permitted cheer and snowball, fighter-only start and paired restart. Unity clients and Android virtual devices also exercised interrupted matches, intentional exits, both votes and role changes between rooms. The in-game Cedar panel shows the admission capability decision separately from the latest action.
3. A local scan of the tracked project and decompressed APK entries found no matches for the checked private-key, cloud access-key, embedded credential and token patterns. The APK had no matches for the editor capture controls, test server override or test image-library name. These pattern checks cover the current tree and a defined set of indicators. They cannot rule out every secret in dependencies or Git history.
4. Android's signing and alignment tools verified the APK and the signer shared by this build and five earlier playtests. The manifest declares internet, camera and an app-specific receiver permission. Camera hardware and AR support are optional. No microphone, location, contacts or media-library permission was requested. Earlier Android 16 tests covered denial and a one-time grant on a virtual camera.

## Before public distribution

Use a protected release key, verify permissions again on a signed build, review provider data disclosures and retention, test a range of physical phones, and validate capacity and operating costs within an approved budget. Keep signing files, cloud logins and administrative access out of Git, builds and support messages. For a sensitive issue, contact the team privately using a trusted channel. Public reports should omit credentials, personal images and active invitations.
