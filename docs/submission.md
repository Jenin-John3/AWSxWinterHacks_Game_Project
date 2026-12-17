# Whiteout · Winter Hacks 2026

**Team Heisenet · Monish R and Jenin John S**

[Public repository](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project) · [Run the game](../README.md#build-and-test) · [Map and controls](../public/how-to-play/index.html)

## Short write-up

Plenty of Indian campuses have winter festivals without a flake of snow. We wanted friends to be able to share a snowstorm wherever they are, with just the phones in their pockets.

In AR Royale, a host invites 2–50 nearby players into a solo or team match. Each phone gets a named virtual opponent for each rival. Approximate GPS positions drive the map. The game separates crowded aim points and the server checks each shot. One life each, last player or team standing wins.

For small groups, Whiteout also offers a 90-second camera duel. Two friends join by code or QR, stay in place and aim by turning their phones. MediaPipe tracks the torso on each device. A blizzard hits both screens at once. The thermal pulse clears the view for 4.7 seconds but protects the player for only 1.25 seconds. Spending it to spot a rival can leave you exposed when the next burst arrives.

Playing alone? Join Spiti Relay, a public 3D arena where up to eight players compete for the fast-recharge zone. No camera or code is needed. After a first online visit, players can also practise offline with bots if their browser retains the cache.

### Where AWS fits

We chose the [AWS open-source track](https://www.wemakedevs.org/aws/winter). Our server runs [Cedar](https://github.com/cedar-policy/cedar) through WebAssembly. A shot can be legal while its hit is forbidden. Cedar checks membership, round timing, ammunition and cooldowns before the shot, then checks the target’s protection before awarding damage. The result screen shows both decisions for a blocked shot. The same [policies](../server/referee.cedar) run in the local Node server, the original hosted demo and the [portable server package](hosting.md).

Camera frames and body coordinates stay on the device. In AR Royale the server receives rounded positions and aim angles. The devices supply these readings, and the game does not identify physical people. Camera duels carry a local on-target flag, so this mode depends on fair play. The public arena computes movement, cover and hit geometry on the server.

### Tools and attribution

Team Heisenet used OpenAI Codex extensively for code, testing, deployment, documentation and demo production. OpenAI ImageGen provided original game imagery and synthetic adult test images for virtual cameras in the demonstration. We ran real game clients and the real pose detector. The labelled camera demonstration uses simulated feeds. Three.js renders the 3D scene and Blender was used for the operator. [Audio sources](audio.md) · [Third-party notices](../public/licenses.txt)

## Video guide

Before submission, test the chosen public HTTPS address on both phones. Use that address in the submission form, video description and end-card QR. The current draft references the first demo host.

| Time | What to look for |
| --- | --- |
| 0–10 s | A whiteout interrupts a duel. One pulse restores visibility. |
| 10–26 s | Two browser clients join the same private room. The detector locks onto a torso locally. |
| 26–36 s | The opponent’s shield blocks a burst. Once it drops, hits count. |
| 36–52 s | The Cedar rule and actual post-match decision log explain the shield. |
| 52–70 s | Two live clients enter the public arena alongside bots. The player reaches the relay. |
| 70–84 s | Scoreboard, offline practice, both creators and the playable QR code. |

The soundtrack uses [Trinarius by Mikael Hellman](https://mikaelhellman.com/tracks/trinarius/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We cut and synchronised the music to the gameplay and mixed it with the recorded game effects.
