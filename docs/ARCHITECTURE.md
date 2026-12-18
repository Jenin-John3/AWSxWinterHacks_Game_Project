# One mat, independent cameras

**Winter Akhada · Team Heisenet · Jenin John S and Monish R**

## What runs where

```mermaid
flowchart LR
    A["Host · Unity"] -->|Input| D
    B["Guest · Unity"] -->|Input| D
    C["Spectator · Unity"] -->|Snowball or cheer| D
    D["WSS · room service"] --> E["One room per invitation"]
    E -->|Who may act?| F["AWS open-source Cedar · WASM"]
    F -->|Allow or deny| E
    E -->|Allowed inputs| G["Akhada.cpp · WASM · 60 Hz"]
    G -->|State| E
    E -->|Shared snapshots| H["All three views"]
    I["Phone · ARCore or 3D camera"] --> H
    J["Offline player + local CPU"] --> K["Akhada.cpp · IL2CPP"]
```

The Android app starts in landscape with no sign-in. The [controller](../Game/Assets/Brrcade/BrrcadeGame.cs) owns screens, the camera lifecycle, input and the active bout. [Court](../Game/Assets/Brrcade/Stage/Court.cs) renders a frame in ring coordinates. [Fight](../Game/Assets/Brrcade/Match/Fight.cs) gives it the same shape of data from offline practice or the online room. Models come from Blender and are packaged in the app. There is no remote model loading.

## From a desk to five numbers

**Placement.** A tracked horizontal plane is the primary path. The client can also use a locally consistent patch of AR feature points. It requires at least nine samples and successive compatible fits. A user with positional tracking and no reliable plane can measure a horizontal edge. [SurfaceFit](../Game/Assets/Brrcade/AR/SurfaceFit.cs) finds the positive depth at which two camera rays intersect a level surface at the specified separation. It rejects near-parallel rays, excessive camera translation and implausible depths. This estimate depends on the physical length and the user's taps. If the centre ray misses or drops more than 8 cm past a desk, the app can offer the last tracked spot for three seconds. It reprojects the point on the original plane and checks the boundary, viewing angle and a fresh raycast. An explicit tap selects a different surface. Once the host chooses a level, both ends of a drag and both reference taps intersect that same height. This avoids a second search at a real edge. None of the methods certifies that a surface is clear.

**Registration.** The host picks A and B. A, the direction from A to B and gravity define a local frame. [TableFrame](../Game/Assets/Brrcade/AR/TableFrame.cs) encodes the ring diameter, A–B distance, two horizontal offsets and yaw. Everyone else measures the same details, in the same order, in their own AR session. Each client rebuilds a local pose and shares any small difference in measured span between the endpoints. An arc shows the required span. A guest can swap the ends or adjust a small error before locking. This is manual registration without an image marker. It does not identify a book automatically, match two room maps or follow an object if someone moves it.

**Stability.** [Tabletop](../Game/Assets/Brrcade/AR/Tabletop.cs) waits for a stable local session anchor, then stops plane, point-cloud and raycast detection. Camera and anchor tracking remain active. The anchor must stay within 11 mm and 1.25° of its candidate for 0.33 seconds. The pose filter holds changes up to 1.8 mm or 0.22° and smooths small corrections. Large corrections or long frame gaps are accepted immediately. These are algorithm thresholds. Actual phone accuracy depends on tracking quality. Tracking loss hides untrustworthy content. A user can return to the original view, adjust locally, rescan in the lobby or use 3D. Local corrections change neither room geometry nor fighter positions. The virtual camera can react to a heavy hit. AR camera poses always come from tracking.

[Edge workflow](../Game/Assets/Brrcade/AR/EdgeSetup.cs) · [per-phone correction](../Game/Assets/Brrcade/AR/LocalCorrection.cs) · [privacy boundaries](PRIVACY.md)

## One authority for combat

A private invitation selects a single Cloudflare Durable Object. [The service](../Relay/worker.mjs) runs separately from the developer's laptop. Room state is transient. It needs no client access keys, AWS sign-in or player database. The [local server](../Relay/local.mjs) and hosted service call the same [room controller](../Relay/room.mjs). The hosted product uses encrypted WebSockets.

1. The room allocates the host, guest or audience role on the server. The host chooses a fighter first. A guest gets the opposing corner. Both fighters choose their mode independently. A changed choice or a lost AR lock can withdraw readiness in the lobby.
2. The app projects the current screen direction into the ring's horizontal coordinates. A short dead zone makes room for thumb jitter. Stick starts, stops, reversals and button presses get priority over repeated direction samples.
3. The server validates the message, constructs the principal and context, and asks Cedar for a decision. The client can request an action. It cannot submit health, damage, stamina, a win or a clock value.
4. A single [C++ simulation](../Game/Assets/Plugins/Android/Akhada.cpp), compiled to WebAssembly for the room, advances in fixed 1/60 s steps. The room publishes active snapshots about 20 times a second. It limits catch-up after stalls. A stale input goes neutral after 300 ms. The app renders the last known state and local pose.
5. [Footwork](../Game/Assets/Brrcade/Match/Footwork.cs) replays a short stick history for the local fighter. It limits the preview to 148 ms and 0.43 arena units, respects the edge and opponent, and stops on stale frames. The preview can be corrected by the next snapshot. No client awards a hit.
6. The referee pauses on a lost fighter connection. A session token can reclaim the seat within the remaining 25-second allowance per round. Rejoining a slow connection can start one additional TLS handshake. Only one connection sends a join or recovery message. New rooms are opened once per attempt. The [transport](../Game/Assets/Brrcade/Match/MatchLink.cs) discards unused sockets. A rematch needs two votes.

## Snow, chai and the crowd

1.3.0 negotiates protocol 3 over the existing WebSocket endpoint. A room keeps the version chosen by its host. A version mismatch asks the player to update. The service can still run isolated older sessions.

- Spectators send a corner number. Only 0 or 1 is legal. The server derives the aim point from the named fighter's feet, supplies the time and consults Cedar. It rejects extra fields, including an attempted strength, duration or position.
- An accepted throw gives 54 simulation ticks of warning. Moving outside a radius of 0.94 arena units dodges it. Chai, a guard and protected states prevent a direct hit. Otherwise 6 stamina are lost and regeneration waits at least eight ticks. The patch reduces grip for 120 ticks. Warmth takes priority. Nobody gets a damage point for snow.
- The room shares one throw every 420 ticks. The targeted corner gets 720 ticks before another throw at that corner. The first second, final 54 ticks, overtime and pauses are closed to new throws. Flight and recovery use the same clock as the fight.
- Three accepted cheers expand the moving chai radius from 0.84 to 1.12 units for 240 ticks. Cheers during that period cannot extend it. Rematches clear crowd effects.

The client interpolates the ball and renders the warning, ice and button timers from the same shared state. [Room rules](../Relay/room.mjs) · [Combat and weather](../Game/Assets/Plugins/Android/Akhada.cpp) · [Weather tests](../Relay/test/winter.test.mjs)

## How AWS contributes

Winter Hacks explicitly accepts [AWS open-source projects including Cedar](https://www.wemakedevs.org/aws/winter). The worker loads [Cedar 4.16.0](https://github.com/cedar-policy/cedar/tree/v4.16.0) as WebAssembly, preparses [nine policies](../Relay/permissions.mjs) and evaluates them in the room. The server uses the decision before changing game state. A failed decision defaults to denial. Cloudflare supplies compute, connections and room isolation. No AWS cloud resources, credits or secret keys are required by this implementation.

| Policy | Effect |
| --- | --- |
| `own-seat` | A fighter can control their own corner. |
| `ringside-only` | Spectators may not drive, ready up, edit a kit, start or vote. |
| `bell` | Movement and attacks are blocked outside active play or during a pause. |
| `protect-recovery` | Reject attacks from knocked-down fighters and restrict a held fighter to escape. |
| `fight-card` | Only a fighter can ready or edit their own choice while waiting. |
| `ring-bell` | Only the host can start a paired, ready and unpaused room. |
| `both-vote` | Only fighters can request a rematch after the result. The room collects both votes. |
| `crowd` | A spectator can cheer during active play. |
| `crowd-throw` | A spectator can throw at a ready target during active play. Both cooldowns are checked on the server. |

**See a real decision.** Join as a spectator, throw snow after the bell, then open the tree icon. The upper row reports a server-side authorization check for fighter control on admission. The lower row reports the actual latest action, including the snowball. The decision names and totals come from the server. The admission check requires no forged gameplay packet. The test suite also sends a disallowed spectator control request to a private test room and checks that it is denied.

## Boundaries for the next release

Keep the room wire format versioned and retain a separate ruleset per game. Before iOS distribution, compile the same simulator for iOS, supply an ARKit loader, replace the Android haptic bridge, add iOS camera-purpose text, review permissions and test signing, safe areas, tracking and network recovery on real devices. The current deliverable is Android only.
