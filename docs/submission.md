# Whiteout · Winter Hacks 2026

**Team Heisenet**  
Monish R and Jenin John S

## Short write-up

How do you give two friends a winter game when there is no snow outside? Whiteout turns a shared room into a 90-second winter arena. Each player opens the same site on their phone, joins a private duel and aims a virtual rifle by moving the camera. A shared snowstorm periodically cuts visibility. The thermal pulse reveals the tracked torso and briefly blocks hits. Timing that pulse is the choice that decides a close round.

We use MediaPipe to detect shoulder and hip landmarks on each device. Camera frames and body coordinates stay on the phone. The server receives an on-target flag when a player fires. A friend can join with a QR code, and a camera-free range makes the controls easy to try.

We chose the AWS open-source track. Our match server runs [Cedar](https://github.com/cedar-policy/cedar) through WebAssembly. It checks the player's membership, the match phase, magazine state and firing cooldown. A shot can be allowed while the resulting hit is denied because the opponent activated a guard. Both clients see the server's decision. The results screen exposes recent decisions and totals. The referee trusts local pose measurements, so the game is intended for friendly play.

AI tools used include OpenAI Codex for implementation and testing and OpenAI ImageGen for the winter artwork. [Audio sources](audio.md) and [third-party notices](../public/licenses.txt) are included.

## Suggested 2 minute 35 second demonstration

| Time      | What to show                                                                                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–12 s    | Show a storm hitting both screens and one player activating Pulse. Cut to the team name and both names.                                                           |
| 12–32 s   | Explain the idea of a winter duel anywhere. Show one phone creating a room and the second joining it.                                                             |
| 32–55 s   | Show camera permission, torso lock, a deliberate miss and a hit. Keep the opponent and both scores visible.                                                       |
| 55–85 s   | Show an incoming whiteout, a block, the return of visibility, a reload and an elimination.                                                                        |
| 85–119 s  | Show the actual AWS Cedar code in server/referee.cedar beside the live app. Explain why a legal shot can be blocked. Open the decision list on the result screen. |
| 119–143 s | Show the two results and a rematch, then switch to the range. Explain that camera frames stay on the phone.                                                       |
| 143–155 s | End with Monish R, Jenin John S, Team Heisenet and the repository link.                                                                                           |

Record with both players' consent. Use only footage cleared for publication. Keep the final YouTube upload under three minutes, public or unlisted, and check it while signed out. The temporary phone test address should stay out of the video and submission.
