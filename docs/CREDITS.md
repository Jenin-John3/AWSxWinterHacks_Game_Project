# Brrcade credits and notices

**Winter Akhada** is a Winter Hacks 2026 project by **Team Heisenet — Jenin John S and Monish R**. Their shared product brief puts a miniature, competitive wrestling bout on the table between friends. The project preserves both teammates' earlier commits. The retired experiments are part of the history and are absent from this game's runtime.

## Original work

- **Characters and world.** Mirchi with a red headband and swept hair, Kullu with a dark topknot and blue gloves, Golu, Nim, Pip, Umpa, the arena, sporting weapons and the trophy come from our [Blender scripts](../Tools/Art). The [game model data](../Game/Assets/Resources/Art) is exported directly from those rigs. Match state drives their animation, including foot placement, contact, throws, recovery and reactions.
- **Visual identity.** The Brrcade crest, Winter Akhada lettering, illustrated mountain market, icon set, shader effects and interface artwork were built for this project. See the [illustration tools](../Tools/Brand) and [shaders](../Game/Assets/Resources/Shaders).
- **Music and sound.** The Snow Market and Dhol layers, snowball impact, chai cue and other game effects are synthesised by the [original score generator](../Tools/Sound/score.py). There are no sampled songs, licensed commercial recordings or external character voices.
- **Game and network.** The [match engine](../Game/Assets/Plugins/Android/Akhada.cpp) runs in both practice and the online referee. [Room policies](../Relay/permissions.mjs) use the AWS open-source Cedar project. The deployed game service runs on Cloudflare.
- **AI assistance.** The team supplied the concept, experience requirements and direction. OpenAI Codex, called Astra by the team, provided substantial implementation assistance across game design, C# and C++ code, procedural Blender modelling, rigging and animation, illustration and sound generation code, multiplayer and policy implementation, tests, debugging, documentation and demo preparation. The practice opponent makes local game decisions. It uses no generative AI service. Simulated play and test inputs are identified in the demonstration and test report.

## Type and runtime dependencies

| Component | Use and licence |
| --- | --- |
| Barlow, Barlow Condensed | The Barlow Project Authors. SIL Open Font License 1.1. [Barlow](../Game/Assets/Resources/Credits/barlow.txt) · [Condensed](../Game/Assets/Resources/Credits/barlowcondensed.txt) |
| Lilita One | Juan Montoreano. SIL Open Font License 1.1. [Licence](../Game/Assets/Resources/Credits/lilitaone.txt) |
| Unity 6000.2.12f1 | Player, rendering, input, UI, audio and native compilation. [Unity terms](https://unity.com/legal/terms-of-service) · [packages](../Game/Packages/manifest.json) · [package notices](notices/) |
| Unity AR Foundation and ARCore XR Plug-in | Local positioning and device support. [AR Foundation](notices/com.unity.xr.arfoundation-license.md) · [ARCore plug-in](notices/com.unity.xr.arcore-license.md) · [plug-in notices](notices/com.unity.xr.arcore-notices.md) |
| Google Play Services for AR | Optional device service. [Google terms](https://policies.google.com/terms) · [privacy details](PRIVACY.md) |
| Cedar WASM 4.16.0 | Copyright Cedar Contributors. Server-side authorization under Apache 2.0. [Upstream](https://github.com/cedar-policy/cedar/tree/v4.16.0) · [licence](notices/cedar-LICENSE.txt) · [notice](notices/cedar-NOTICE.txt) |
| ws | Local development server and network checks. [MIT licence](notices/ws.txt) |
| resvg-js | Build-time illustration rasterisation. [Mozilla Public License 2.0](notices/resvg-js.txt) |

The demo uses OpenCV, Pillow and FFmpeg for the edit. Earshot provided local audio measurements and mix checks. The Galaxy S24 excerpt came from the team. The [capture notes](DEMO.md) identify physical, emulated and simulated views.

Development tools include Blender, LLVM/Clang, Node.js, npm, Vite, the Cloudflare CLI and Workers toolchain, Python, NumPy, SciPy, SoundFile, the Android SDK and NDK, OpenJDK and FFmpeg. See the [relay lockfile](../Relay/package-lock.json) for pinned dependencies. Each tool retains its respective upstream licence. No team or organizer endorsement by those providers is implied.
