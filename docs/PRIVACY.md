# Brrcade privacy guide

**Winter Akhada · Android playtest · 18 December 2026**

Team Heisenet — Jenin John S and Monish R

You can practise in the 3D arena without signing in, granting camera access or joining a server. We built no ad network, marketing tracker, voice chat or public player directory into this game.

## When you choose a view

- **3D Arena** uses an in-game camera. You can swipe to move it. No camera permission is needed.
- **Tabletop AR** requests the rear camera once you choose Open Camera. Unity AR Foundation uses Google Play Services for AR to track motion, detect horizontal surfaces and anchor the ring locally. The game draws the camera view without recording it. Our code does not send camera images, video, room scans, landmarks, motion sensor readings or a real-world location to the room server. There is no Cloud Anchors or Geospatial API integration.
- For shared placement the host taps two physical details in order. If surface detection is slow, the app can fit a flat patch to nearby AR feature points or infer height using a measured edge. It performs these calculations on the phone. Five numbers are sent to the room — ring diameter, distance between the two points, two horizontal offsets and a rotation. Those relative measurements are visible to other room members. A guest repeats the taps on their own phone. The blue arc is drawn from the host's distance. Drag, height and angle corrections after locking stay on that phone. The measurements contain no image or real-world map. Changing the view on one phone never sends a video feed to another.
- You can decline permission and choose Use 3D. Change access later in Android's app permissions. A camera permission already granted remains an Android setting until it expires or you revoke it.

This application runs on [Google Play Services for AR](https://play.google.com/store/apps/details?id=com.google.ar.core) (ARCore), which is provided by Google and governed by the [Google Privacy Policy](https://policies.google.com/privacy).

Google describes its own collection of account or device identifiers, performance and diagnostic information and API usage when using ARCore. Read [Google's AR data overview](https://support.google.com/ar/answer/12148145?hl=en) and [ARCore's data disclosures](https://developers.google.com/ar/develop/play-safety-label) for details. The platform may also require installation or updates.

## When you play online

For a slow join the game may open one backup connection to the same room. Only one connection requests a seat. The game sends the invitation, seat request, fighter and fight style selections, optional ring measurements, controls, cheers, snowball targets by fighter corner, readiness, rematch requests and connection messages over an encrypted WebSocket to our Cloudflare-hosted referee. It returns the shared fight state, room membership by role, game results and relevant authorization decisions. Players and spectators see match events. Their IP addresses and seat recovery secrets are not in game snapshots.

The server uses [Cedar](https://www.cedarpolicy.com/) locally inside the worker to check permissions. There is no AWS account login and no external AI analysis of gameplay. The hosting platform sees connection information including IP addresses. Our entry point uses the IP for connection throttling. The referee keeps the active room in memory and has a 30-minute lifetime limit from creation. The game does not save match histories in a database. Restart, inactivity or the host leaving can close a room sooner. Infrastructure-level security logs and diagnostic data have separate handling by the provider. See [Cloudflare's privacy policy](https://www.cloudflare.com/privacypolicy/) and [Unity's privacy policy](https://unity.com/legal/privacy-policy).

**Keep invitations private.** Someone with the code can take the available second seat or join the audience. Copy puts the invitation on the Android clipboard. The game never reads your clipboard. If a code leaks, leave and create a fresh arena. A random reconnect token stays in process memory on each player device. Closing the process can lose that seat.

## Settings and control

The device stores local preferences such as fighter, music, effects, haptics, frame-rate option and help progress. Clearing app storage removes these preferences. The game does not request access to contacts, microphone, GPS or your media library. Opening a privacy or credits link takes you outside the app, where the destination's policies apply.

For questions, contact Team Heisenet through the [project page](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project). Please keep active invitations, session tokens, identifying information, raw logs and images of your surroundings out of public reports.
