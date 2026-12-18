# Whiteout field test

## Which game is running?

| Mode | How it knows who you are aiming at | End of a life |
| --- | --- | --- |
| AR Royale, 2–50 phones | The room assigns each phone a seat. A rival’s virtual avatar represents that seat. GPS only helps place it. | One life. Stop camera and location, follow the standings and wait for a winner. |
| Camera duel, 2–4 phones | MediaPipe estimates torsos locally. With several rivals, tap a highlighted torso to assign a name. Ambiguous matches lose their assignment. | The red tint disappears for three seconds. First to three eliminations or the leader after 90 seconds wins. |
| Spiti Relay, up to 8 players | The simulation knows the players’ virtual positions and computes cover and aim. Bots fill gaps. | Respawn and continue until 12 eliminations or the 150-second clock. |
| Local arena and drills | Offline bots use the local simulation. Solo camera and firing range drills use the online referee. | Practice scores are separate from multiplayer. |

The original camera duel treats a single visible torso as the other seat. In a crowd, coordinates from the camera alone do not say which phone belongs to a person. AR Royale removes that guess. It never attaches a real identity to a body.

## Follow one shot

1. **Join.** Asha hosts a private room and Ravi joins via its eight-character code. Each gets a distinct ID, display name and reconnect token. Even two players requesting the same name get different labels. Only the owning phone receives its token.
2. **Locate.** After consent the phones round their GPS readings. The server keeps the starting point and publishes relative positions on a 5 m grid once the match starts. The grid is a display resolution. Actual error can be larger.
3. **Aim.** Asha sees Ravi’s avatar around his approximate bearing. If multiple rivals share a bearing, the server spreads them across available directions and heights. For pairs under 10 m apart it picks a virtual direction from their IDs. Tapping a map name highlights it. The player must still turn or swipe to aim.
4. **Check.** Asha sends shot sequence, aim angles and the selected seat. Her socket identifies the shooter. The server checks timing, ammo, position freshness, the assigned slot, allegiance and shield. The client cannot award itself damage or a kill. A blocked shot still costs ammo.
5. **Resolve.** The sixth unblocked hit takes Ravi to zero health. Asha gets one kill. Ravi disappears from the target list and map. His screen shows his username and who eliminated him. He can see the standings without receiving further map coordinates.
6. **Finish.** In solo, one surviving player wins. In teams, one surviving side wins, including its eliminated members. Forfeits give no kill credit. Simultaneous final timeouts can yield a draw.

## Before bringing 50 phones

- Run the game and matching server on HTTPS. Use a private room with consenting players. Only participants should get the code. Stay in clear, stationary places. Keep bystanders out of frame.
- Try two phones first. Allow camera and location on the host first. Use both horizontal grips, rotate, drag to aim, expand the map, pick a name and test Pulse. Check that an eliminated phone stops using the camera and cannot fire.
- Try four phones across both teams. Switch sides before start. Confirm friendly fire is disabled, two players cannot score the same elimination and the winning side is the same on all four screens.
- Try a larger lobby with several devices in one GPS cell. Compare the individual map entries, unique labels, held-fire behavior and performance with battery saver on. Check Android and iOS independently.
- Watch for stale GPS at 20 seconds, forfeits after 45 seconds without a valid fix, and reconnects within 25 seconds of a dropped socket. Keep the original tab open. Refreshing loses the private token.
- On a full field, observe actual frame rates, connection drops, device temperature and battery drain. The synthetic tests below do not measure physical phones, sensor calibration or outdoor network quality.

## Reproduce the checks

After a build, run `npm test` for game and projection rules, `npm run test:ground` for 50 local WebSocket clients, and `npm run test:royale` for two Chrome contexts with fake cameras and GPS. The 50-client test exercises a reconnect, an off-axis shot, five simultaneous firing waves and 49 eliminations. All clients must agree on the winner and total kills.

The Node process or Cloudflare room owns live state in memory. A server restart can end a match. Sensor readings can be spoofed and walls are invisible to the camera logic. The field mode is for friendly, private games. Its map can reveal approximate locations to other participants.

[Projection](../src/ground.js) · [Room and scoring](../server/ground.js) · [Socket checks](../server/ground-host.js) · [Cedar rules](../server/referee.cedar) · [Deployment](hosting.md)
