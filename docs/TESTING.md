# Android playtest report · Winter Akhada 1.3.0

**Team Heisenet · Jenin John S and Monish R · 18 December 2026**

The [game](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/966824c) and [build settings](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/commit/185c0a5) cover one game for Android. We tested the installed player, the simulator, independent Unity clients and the hosted service with scripted input. Physical evidence is limited to the [earlier Galaxy S24 placement recording](#physical-test-boundary).

[Reproduction steps](DEVELOPMENT.md) · [Phone test guide](PLAYTEST.md) · [Security review](SECURITY.md) · [Demo sources](DEMO.md)

## APK identity

### Public release · 19 December 2026

Use these values for the [GitHub release](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/releases/tag/v1.3.0). The earlier private build below has a different signature and checksum.

| Check | Public APK |
| --- | --- |
| File | [Brrcade-1.3.0.apk](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/releases/download/v1.3.0/Brrcade-1.3.0.apk) · 41,001,879 bytes · version code 7 |
| APK SHA-256 | `2b29ce89d5a4f3a17fc5eae00f47464e84f6761b34df781812f9dc96188f207f` |
| Signing certificate SHA-256 | `6934a913e87406c7a48edc031b00dbbdf0761617db689c4b134eb9ed50e4d59b` |
| Verification | Android APK Signature Schemes v2 and v3, one release signer, 16 KiB alignment and a non-debuggable manifest |

The release uses the tested Unity player with a new signing key. We compared the names, lengths and SHA-256 digests of all 534 uncompressed entries against the team playtest. All matched. The installation and gameplay runs below used the private build. To switch to the release, uninstall the private build first. This clears the app's local data.

### Team playtest · 18 December 2026

| Check | Result |
| --- | --- |
| Team playtest | `Brrcade-1.3.0.apk` · 41,000,595 bytes · version code 7 |
| SHA-256 | `42ebf5b62781992ba7781db66469412ed076910569f0cbfb409a544e8edc57ed` |
| Application | `in.heisenet.brrcade` · minimum API 24, target 36 · ARM64 and ARMv7 · GLES 3 · landscape · optional AR |
| Package | ZIP integrity passed. 534 entries totalling 120,459,447 bytes before compression. APK alignment checked at 16 KB. The minimum ELF load alignment of each of the ten ARM64 shared libraries was 16,384 bytes. |
| Signing | APK Signature Scheme v2 verified. The Android Debug signer matched the team's five earlier playtests. This is a private sideload build. Store distribution needs release signing. |
| Unity | Zero build errors and one warning. Unity reported a change to the ARCore package's editor-only TestReferenceImageLibrary asset. The APK scan found no test library name or editor capture control strings. |
| Installed files | We could inspect 82,304 KiB on Android 16 and 72,152 KiB on Android 11 in the installed package directories. These partial counts exclude protected caches, app data and Google Play services. |

### Public source check

We cloned the public repository without credentials, updated it to `185c0a5`, ran the tests and built Android. The second package had 41,000,591 bytes, all 534 entry names, the same version and signer, and passed signature, ZIP and alignment checks. A second anonymous clone started with no project Library. It produced 41,000,587 bytes with the same package identity, signer, entry names, successful alignment and ZIP checks, zero errors and one editor warning. Both checkouts stayed clean. Independent Unity builds differ at the binary level, including build IDs and the native frame pacing library. Only use the hash above for the distributed team file.

## Android runs

These were isolated Android virtual devices at 1520 × 720 with ARM translation. The camera remained ungranted throughout the 1.3.0 runs. Online tests used real private rooms with scripted opposing clients. Timings include the test rig and network.

| Scenario | Observed result |
| --- | --- |
| Android 16, ARM64 | Updated directly from 1.2.2. Android kept the original install timestamp and permission choice. The home screen, fighter selection, weapon previews, camera notice and 3D arena rendered. |
| Android 16 host | A mismatched choice was corrected to spear versus katana. Disconnecting the guest froze the fight at tick 618. The guest returned after about 5.4 seconds with the same gear. Knockout at tick 1682, HP 0–52. Both voted for another round. |
| Android 16 guest | Fists did not match the host's katana. The guest changed to scythe. Going to Android Home paused the room at tick 363. About 11 seconds after the spectator observed the pause, the guest recovered the seat with the original gear and cheer. HP 87–0 at tick 1703. Both votes worked. |
| Android 16 spectator | Tapped both names, attempted another throw during cooldown, opened the Cedar panel, cheered three times, orbited the ring and stayed for a rematch. A direct hit on either corner left 100 HP, took stamina from 100 to 94 and triggered ice. In a second run chai saved the other fighter at 100 stamina. The menu exit released the spectator. |
| Four guest joins | Time from tapping Join to the host observing the seat was 5.39, 4.05, 4.48 and 12.28 seconds. All four exits released the slot. A longer outage can exhaust the 25-second recovery allowance. |
| Android 11, ARMv7 | Explicit 32-bit install. Kullu used a scythe against the practice CPU's katana. A knockout led to a fresh rematch and a second result. The first-start issue and repeat checks are below. |
| Android 11 spectator | Two snowballs, a blocked repeat, three cheers, wider chai, an independent viewing angle and a rematch. In the completed run the first hit cost six stamina and the second melted at chai. Final HP 70–0 at tick 2513. Leaving removed the spectator from both clients. |

Sampled proportional set size with `dumpsys meminfo` was about 354–374 MiB in Android 16 tests and 188–203 MiB in Android 11 tests. These snapshots do not establish peak memory, leak behaviour, battery use, sustained frame rate or heat on phones. The app offers 60 and 30 FPS targets.

### Issues and earlier checks

- A first launch during initial setup of a new Android 11 emulator returned to the launcher. The Android activity log reported `handleRelaunchActivity`, followed by Unity receiving a destroy request and exiting with status 0. Reopening worked. After the device settled, a clean install, a stop and start, an in-place reinstall and a test-data reset each reached the menu with a stable process ID for the 15-second observation. The cause of the relaunch is unconfirmed. A similar symptom occurred in an earlier emulator build.
- Rapid removal and reinstallation of earlier builds produced two emulator storage errors despite free space. A stale directory owner was visible on Android 16. The Android 11 cause was unclear. Resetting the isolated test app data restored both. For team builds with the same key, use **Update**. An older Android 11 image also failed to translate 64-bit Unity code. We exercised ARM64 on Android 16.
- Earlier Android 16 tests verified the denied-camera path, a one-time grant on a virtual camera, the unsupported-service message and switching to 3D. The new build retained the denied state during upgrade. We have no new physical permission or tracking measurements.
- A spectator test initially expected a stamina loss even on hot chai. We corrected the assertion to inspect the landing tick for warmth, ice and stamina. The two Android layouts also required different menu coordinates. Both full exit paths passed using the visible buttons.

## Gameplay and networking

- **37 of 37** [automated tests](../Relay/test) passed in the public checkout. They cover combat, input ordering, match agreement, recovery, capacity, Cedar decisions and crowd behaviour. The dependency audit reported zero known vulnerabilities for the locked relay dependencies at test time.
- [Unity verification](../Game/Assets/Editor/VerifyGame.cs) completed 48 native practice bouts, 40 combinations of gear, difficulty and seat, and six invalid pairings. Tests at 30, 60 and 120 Hz with simulated delays of 25, 62, 120 and 270 ms checked bounded movement prediction. Physical touch-to-display latency remains unmeasured.
- In the hosted [three-client test](../Relay/test/live.mjs), 625 common snapshots agreed through tick 2264. The server denied spectator fighter control, allowed snow and cheers, enforced the shared cooldown, froze on disconnect and accepted both votes. The local public checkout compared 374 common snapshots through tick 1638.
- The Unity transport checks covered direct, stalled, late, failed, cancelled and offline connections. Live sockets exercised intentional departure, both players editing a choice, recovery, knockout and rematch.
- Three live Unity 3D clients completed a fist bout through the final freeze, a result at tick 4500 and a rematch for the demo. The host and guest recorded 57 and 23 simultaneous movement and attack samples. On the final run all three views showed Mirchi winning on points with seven hits and 52 damage to Kullu’s six hits and 42 damage. Both fighters returned for the rematch. During assembly reload each editor logged a curl write error. The clients completed their live match and exited.

### Spectator screen sizes

Two additional live three-client matches exercised the spectator UI at 1200 × 900 and 2340 × 1080 in the editor. The tests supplied different safe areas. Both reached a throw, landing, Cedar decision, wider chai, result and rematch. Both named snowball controls and Cheer were visible without overlap. These are simulated sizes.

## Winter balance

We ran `node Relay/test/crowd-balance.mjs 4000 73511`. Each row used 4,000 paired seeds with seats reversed for each of four crowd behaviours. In total, **224,000** CPU bouts. The figures are the first listed kit's share of points, counting a draw as half.

| First / second | Quiet | Target first | Target second | Alternate and cheer |
| --- | ---: | ---: | ---: | ---: |
| Fists / fists | 50.00% | 47.71% | 52.29% | 50.00% |
| Katana / katana | 50.00% | 48.00% | 52.00% | 50.00% |
| Katana / scythe | 50.83% | 48.15% | 52.89% | 51.16% |
| Katana / spear | 50.92% | 48.13% | 53.18% | 53.14% |
| Scythe / scythe | 50.00% | 47.06% | 52.94% | 50.00% |
| Scythe / spear | 51.34% | 48.35% | 53.84% | 53.93% |
| Spear / spear | 50.00% | 47.46% | 52.54% | 50.00% |

Compared with quiet play, repeatedly targeting one side moved that kit comparison by at most about three percentage points. Alternating throws with cheers took 27.21 seconds per bout on average, compared with 28.67 seconds in quiet rooms. These are controlled CPU scenarios. Skilled players can time throws and guards differently. [Rules for the crowd](ARCHITECTURE.md#snow-chai-and-the-crowd)

## Tabletop validation

- The current verification run completed **1,500** synthetic transforms and **1,200** measured-edge poses. Cases included noisy points, translated cameras, reversed corners, off-centre dragging, fixed height and rejection of ambiguous geometry.
- Three independent [Unity XR Simulation clients](../Game/Assets/Brrcade/Tests/XRRoom.cs) entered a real hosted room. The guest rescanned and the host observed readiness withdraw and return. Across **345 common ticks** the [comparator](../Tools/check-views.mjs) found identical HP, stamina, positions, actions, kits, cheers and weather. This included 16 flight, 41 landing and 37 boosted-chai samples. In the separate demo capture 183 common ticks matched. The 1.82 and 1.83 mm differences between simulated centres describe only this virtual fixture.
- In earlier tests of the same placement workflow we moved the view past a desk edge and kept the desk height with **Use Spot**. With detectors disabled the test dragged the preview, tapped the ends of a 30 cm ruler and orbited the camera. A reference moved 371 screen pixels without changing the fixed level. The measured-edge estimate was 0.499997 m for the 0.500 m virtual tabletop with known endpoints. An independent local adjustment, undo and reset kept the shared measurements unchanged.

## Physical test boundary

### Samsung Galaxy S24 · Earlier playtest

The team's 94-second screen recording shows floor and desk scanning, resizing, reference taps, locking and the host waiting room. The exact version is unknown. It shows no opponent or fight. The first usable floor target appeared about four seconds after the camera view. Aiming at a plain desk made placement briefly unavailable. The current release offers recent-spot recovery and a measured-edge alternative.

We sampled seconds 77.5–84.5 at 30 fps. The visible ring centre moved about 51 pixels horizontally. In the 210 resampled frames a fitted tangent to the outer rim was within two image pixels of a grout seam on the 392-pixel-wide recording. Compression, perspective, frame resampling and fitting error limit this observation. It says nothing about drift along the seam, absolute motion in centimetres or alignment between devices.

### What still needs a phone

A OnePlus user reported drift and the team reported delayed movement. We lack the exact OnePlus model and a physical 1.3.0 comparison. Test the anchor filter, larger mat, measured edge, saved spot and stick response on both phones. Swap who hosts. Check drift, latency, battery and temperature over multiple matches. [Follow the field guide](PLAYTEST.md). We cannot guarantee a placement success rate, sustained frame rate or compatibility with every Android device.
