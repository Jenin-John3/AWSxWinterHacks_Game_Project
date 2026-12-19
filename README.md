# Brrcade · Winter Akhada

**Team Heisenet · Jenin John S and Monish R**

[Winter Hacks 2026](https://www.wemakedevs.org/aws/winter) · Unity for Android · v1.3.0

Too cold for the field between classes? Turn a desk into a wrestling ring. Two friends box, grapple and slam while the crowd throws snowballs. When the mat freezes over, both fighters want the same cup of chai.

### [Download the Android APK · v1.3.0 · 41 MB](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/releases/download/v1.3.0/Brrcade-1.3.0.apk)

Android 7+ · ARM64 or ARMv7 · OpenGL ES 3 · Camera optional

[Release notes](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/releases/tag/v1.3.0) · [SHA-256 checksum](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/releases/download/v1.3.0/Brrcade-1.3.0.apk.sha256) · [Signature and tests](docs/TESTING.md#apk-identity)

**Already using the private playtest?** The public APK has a new signing key. Uninstall the private build first, even if it also says 1.3.0. Uninstalling clears local settings.

[Try a match](#play-a-match) · [Set up a table](docs/PLAYTEST.md) · [Build the APK](docs/DEVELOPMENT.md) · [Read the entry](docs/ENTRY.md) · [Demo and footage notes](docs/DEMO.md)

![Mirchi and Kullu in boxing stance on the Winter Akhada home screen, captured from the installed Android 16 emulator build](docs/media/home.jpg)

## Play a match

**Install.** Open `Brrcade-1.3.0.apk` from Downloads on your Android phone and follow the installation prompts. Use the same release on every phone in a room. Tabletop AR needs a compatible device. You can play the entire game in 3D without camera access.

**Try it alone.** Choose **Practise**, a fighter and a style, then **3D Arena**. You can learn the controls offline without a camera or account. The settings offer 30 and 60 FPS targets.

**Invite a friend.** Choose **Create Arena**. Select a fighter, a style and a view. In the lobby, share the seven-character invitation privately. The other fighter selects **Join Match**. Both must choose fists or both must choose weapons. In a weapon bout they can bring different weapons. Either can change their choice before the bell.

**Bring a crowd.** Up to 12 friends can choose **Spectate** using the same code. Each gets an independent camera. Swipe to orbit the 3D ring or move around a tracked table. Tap a fighter's **Snowball** button or **Cheer**. A lost fighter connection pauses the bout for a limited time. A rematch takes two votes. Online play needs internet, even around the same table.

![A host, guest and spectator viewing one live match from three independent Unity XR Simulation clients](docs/media/three-views.jpg)

*This frame from the demo combines three Unity XR Simulation clients in a live hosted room. The inputs are scripted. The wooden table and tracked cameras are simulated.*

## Play from the stands

| Snowball on Kullu · Unity 3D | Three cheers for chai · Android 16 emulator |
| --- | --- |
| ![A spectator throws at Kullu and a yellow target marks his old position](docs/media/snow.jpg) | ![Both fighters can use the wider orange circle after three cheers](docs/media/chai.jpg) |

**Throw snow.** Tap a name once. The target stays where the fighter was when you tapped. They have 0.9 seconds to move, guard or reach hot chai. A direct hit costs 6 stamina and zero health. The patch can make either fighter slip for two seconds. Everyone shares a seven-second wait between throws and a twelve-second wait for the same target. The buttons show when you can throw again.

**Cheer.** Every three cheers widen the moving chai circle for four seconds. Either fighter can use the extra warmth. Try saving a cheer for the final freeze.

## Set up a shared table

The host scans a well-lit, textured surface and places a 60 cm mat. Drag, pinch or twist to fit it. If the target slips past a desk edge, **Use Spot** can recover a recent tracked position. When a plain desk is hard to detect, try **Use an Edge** with a measured ruler or book.

Pick two fixed corners and agree which is **A**. Everyone taps the same physical A and B in that order, even from the far side. Compare the ring preview before locking. For a reversed view, use **Swap A / B**. A small correction on one phone leaves everyone else's view alone.

| Host looking toward the ruler | Guest across the desk |
| --- | --- |
| ![Host preview with A on the left](docs/media/host.jpg) | ![Guest preview from the opposite side with A on the right](docs/media/guest.jpg) |

*The previews are from the same XR Simulation test. Each phone tracks locally and uses five shared measurements. Matching the corners is manual. There is no automatic shared map.*

Tabletop AR requires a [supported device](https://developers.google.com/ar/devices), Google Play Services for AR and camera permission. The game sends no camera images to the room. You can choose 3D if tracking is unreliable or you prefer to leave the camera off. [Physical test and adjustment guide](docs/PLAYTEST.md) · [Privacy](docs/PRIVACY.md)

## Win the bout

Aim for a knockout or lead on health at 75 seconds. A tie starts a ten-second sudden-death period. The first health advantage wins. If the fighters stay level, the round ends in a draw.

| Control | What to try |
| --- | --- |
| Left stick | Move relative to your view. Your fighter faces the opponent. Flick twice in one direction for a burst costing 12 stamina. |
| Guard and counter | Pull away just before a strike. A well-timed block offers a brief **Counter** on the quick attack button. Grapples beat a guard. |
| Quick and heavy | With fists, land two punches and follow with a kick. Move while attacking. Repeating one attack eventually costs extra stamina. |
| Grapple | Get close. After a catch, choose **Throw** or **Slam**. If caught, tap **Escape** early while you have stamina. |
| Finish | Catch a rival at 30 HP or less and keep 20 stamina available after the grapple. Tap **Finish** for the special slam. |
| Chai and ice | Stand in the orange circle for faster recovery. It moves every 12.5 seconds. Ice reduces grip and expands again in the last 15 seconds. |

| Style | Quick / heavy | Advantage | Opening for your rival |
| --- | --- | --- | --- |
| Fists | Punch / kick | Fast close combinations | Punches need a short gap |
| Katana | Slash / cleave | Fastest first strike | Short reach among the weapons |
| Scythe | Hook / sweep | Wide, powerful swings | Slow recovery after a miss |
| Spear | Jab / thrust | Longest reach | Reduced damage up close |

| Scythe against katana in practice | Boxing in the final freeze |
| --- | --- |
| ![Kullu fights the CPU in Android 11 emulation](docs/media/practice.jpg) | ![Kullu and Mirchi box over the chai circle in a live Unity 3D match](docs/media/freeze.jpg) |

*Left shows Android 11 emulation. Right shows a hosted Unity 3D match. All the screenshots here use scripted input in the 1.3.0 playtest cycle.*

## What AWS does

The referee runs [AWS open-source Cedar](https://www.wemakedevs.org/aws/winter) 4.16.0 as WebAssembly. It checks [nine policies](Relay/permissions.mjs) against the authenticated seat and current room state. The host can start a ready pair. A spectator cannot control a fighter. The same spectator can cheer and throw snowballs during live play. A throw requires a ready target and an unpaused room.

To see both decisions, join via **Spectate**, tap a snowball after the bell and open the tree icon. The top row is the server's fighter-control check at admission. The lower row shows the latest action. An [integration test](Relay/test/live.mjs) also attempts a forbidden control request.

| Android 16 emulator hosting a weapon bout | Spectator decisions from a Unity XR room |
| --- | --- |
| ![Mirchi using a spear against Kullu with a katana](docs/media/online.jpg) | ![Cedar denies fighter control under ringside-only and allows a Snowball under crowd-throw](docs/media/cedar.jpg) |

Cloudflare hosts the live rooms independently of the team laptop. The [room](Relay/room.mjs) validates inputs and calculates the result with the same [60 Hz C++ simulation](Game/Assets/Plugins/Android/Akhada.cpp) used in practice. Cedar is the AWS contribution. This design requires no paid AWS resources or cloud credentials in the APK. [Architecture and policy details](docs/ARCHITECTURE.md)

## Evidence and limits

The [test report](docs/TESTING.md) covers signed Android installs and upgrades, 37 automated engine and room tests, 224,000 simulated bouts measuring spectator impact, network recovery and a comparison of shared states across three independent Unity XR clients. A Galaxy S24 recording shows placement on an earlier build. A OnePlus user reported drift. The new placement and movement changes still need physical comparison across phones. Sustained frame rate, thermals and real-world alignment remain open.

| For players | For developers and reviewers |
| --- | --- |
| [Two-phone guide](docs/PLAYTEST.md) | [Unity, relay, art and test setup](docs/DEVELOPMENT.md) |
| [Camera and data use](docs/PRIVACY.md) | [Security review](docs/SECURITY.md) |
| [Demo chapters and capture notes](docs/DEMO.md) | [Project write-up](docs/ENTRY.md) · [Submission checklist](docs/SUBMISSION.md) |
| [Post-event roadmap](docs/ROADMAP.md) | [Credits, AI assistance and third-party licences](docs/CREDITS.md) |

## Team and history

Jenin John S and Monish R developed the concept and direction as Team Heisenet. OpenAI Codex provided substantial assistance with design, implementation, original art and sound scripts, testing, documentation and demo production.

The team explored camera duels on 17 December 2026. On 18 December we retired Whiteout and began a fresh Unity implementation of Winter Akhada. The earlier work and both teammates' commits remain in Git history. Winter Akhada is our only entry for this event.
