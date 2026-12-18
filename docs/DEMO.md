# Winter Akhada · Demo and capture notes

**Brrcade 1.3.0 · Team Heisenet · Jenin John S and Monish R**

Two students, one desk and a crowd that can interfere without deciding the winner. The demonstration starts with that interaction. Captions carry the story with sound off. The score and sounds come from the game.

## Running order

| Start | What to watch |
| --- | --- |
| 0:00 | Snowball on Kullu. A warning appears under his feet. Meet Mirchi and Kullu on the Android home and fighter screens. |
| 0:14 | Agree on fists or weapons. Compare the katana, scythe and spear. Pick AR or camera-free 3D. |
| 0:25 | Earlier Galaxy S24 recording. A person resizes a mat on the floor, locks it and moves the phone beside a tile seam. |
| 0:36 | Unity XR Simulation. The host places the mat and marks the ruler. The guest marks the same ends from across the desk. Watch both cameras at the bell. |
| 0:55 | A spectator taps Kullu. The ring marks his position, the ball lands and the game reports lost stamina. |
| 0:59 | The live Cedar panel shows denied fighter control and an allowed snowball. Read the server policy alongside the next throw. |
| 1:10 | Host, guest and spectator views at once. Three cheers widen chai. The guest dodges a snowball and leaves ice behind. |
| 1:22 | Android 16 host. A test guest disconnects. The clock stops and the same fighter returns with the original weapon and health. |
| 1:36 | Fists in 3D. Two punches and a kick, then a double-flick dash. |
| 1:46 | Hot chai and the final freeze. The ice spreads with 15 seconds left. |
| 1:58 | Back to the simulated desk for a knockout, both rematch votes and team credits. |

![A live bout seen by the host, guest and spectator in three independent Unity XR Simulation clients](media/three-views.jpg)

## Sources and edits

- The Galaxy S24 portion is manual input on an earlier playtest. We removed the black margins, private invitation strip and audio. It shows one phone placing a ring. Physical cross-phone alignment remains open. [What the recording establishes](TESTING.md#physical-test-boundary)
- The menus, camera choice and interrupted bout were captured from the installed 1.3.0 APK in an Android 16 emulator with scripted touch input. A test client deliberately disconnects and reclaims its seat. The server and Android player run their ordinary match code.
- The desk, ruler and tracked cameras are a [Unity XR Simulation environment](../Game/Assets/Brrcade/Tests/DeskFixture.cs). Three independent clients connected to a live hosted room. The [scripted input](../Game/Assets/Brrcade/Tests/XRRoom.cs) uses the same placement screens. Placement, joining and combat use the ordinary game logic. The test supplies inputs and records the result. The three view recordings started within seven milliseconds. A network update can arrive on different frames.
- A different hosted fight supplies the boxing and 3D spectator shots. Both Unity matches use [editor viewport capture](../Game/Assets/Brrcade/Tests/Footage.cs) from the 1.3.0 playtest cycle, before a final cap on the apparent size of ambient snowflakes near a camera. Every excerpt runs at real-time speed. The cut switches between bouts and calls out the return to the desk.
- The server runs [nine policies](../Relay/permissions.mjs) with AWS open-source Cedar on Cloudflare. The upper panel row is the control capability check at admission. The lower row shows a real snowball request. The policy excerpt matches the source with spacing for legibility. A separate [integration test](../Relay/test/live.mjs) attempts a forbidden spectator control action.
- The soundtrack uses the game's original synthesised music and effects. The Unity cue log supplies event timing and pitch. The Android and phone sections use effects timed in the edit. There is no microphone track.

## Local master

**Winter-Akhada-1.3.0.mp4** runs 2 minutes 13.03 seconds. It has 3,991 H.264 frames at 1920 × 1080 and 30 fps, ten chapters, and a 48 kHz stereo AAC track. Both streams decoded completely. Each Unity frame was checked against the playtest screen log to exclude invitations and lobbies. The local audio check measured −15.5 LUFS integrated, −1.5 dBTP true peak and zero clipped samples.

Private footage and the master are outside Git. For the approved YouTube upload and signed-out test, follow the [entry checklist](SUBMISSION.md).
