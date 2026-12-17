# Whiteout audio credits

Team Heisenet edited the game effects from the recordings and sound designs below. All eight source pages listed [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) when checked on 17 December 2026. Each link goes to the contributor's asset page.

| Credits                                                                                                                                                                                                | In the game                                    | Changes                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [Gunshots](https://opengameart.org/content/gunshots) by kurt                                                                                                                                           | Three rifle reports and incoming fire          | Separate takes from `22 Magnum.wav` and the last report from `Unkown.wav`, edited for pitch, tone and decay. |
| [Gun reload sounds](https://opengameart.org/content/gun-reload-sounds) by SpringySpringo                                                                                                               | Magazine change and the action in each shot    | Retimed and rebalanced the airsoft rifle recording.                                                          |
| [Metal Interactions](https://opengameart.org/content/metal-interactions) by qubodup                                                                                                                    | Hit confirmation, incoming hit, down and pulse | Cut, filtered and pitched the metal strike, button press and swing.                                          |
| [Ice spells](https://opengameart.org/content/ice-spells) by bart, from a PDsounds recording by Stephan                                                                                                 | Thermal pulse and down                         | Combined the two ice clips with the metal transients.                                                        |
| [16 button clicks](https://opengameart.org/content/16-button-clicks) by Independent.nu, submitted by qubodup                                                                                           | Menu tap                                       | Shortened and filtered button 02.                                                                            |
| [Park ambiences](https://opengameart.org/content/park-ambiences) by Thimras                                                                                                                            | Whiteout gusts                                 | Crossfaded a winter field recording from Adelaide, Australia, from 1m50s to 2m05s.                           |
| [wind whoosh loop](https://opengameart.org/content/wind-whoosh-loop) by SketchMan3, adapted from [Loopable Dungeon Ambience](https://opengameart.org/content/loopable-dungeon-ambience) by JaggedStone | Whiteout gusts                                 | Layered the wind across the field recording at varying levels.                                               |

## Playback

The browser decodes the effects locally with Web Audio. Firing rotates three takes. The magazine sound lasts 1.72 seconds to match the 1.73 second reload. A 13-second wind loop follows storm intensity. Muting or hiding the tab fades the mix. The game never needs microphone permission.

The short cues use PCM WAV and the longer effects use MP3. The first and last half seconds of the wind file overlap the loop so the decoder's padding stays outside the repeated section.

## Verification

On 17 December 2026 the ten files totaled 360,347 bytes. They decoded in Chromium with mobile emulation. A test with 24 shots at 145 ms intervals, overlapping hits, return fire, wind, a pulse, reload and one more shot measured −17.8 LUFS integrated and −2.1 dBTP with zero clipped samples. Real match levels vary with the timing of play.

Earshot rated this seven-second Web Audio test mix as likely recorded or professionally produced. In isolation, the classifier was uncertain about the three short reports and the loop. A second pass on the first 200 ms of each report rated two as likely recorded, and the third remained uncertain. All three attacks come from separate takes in the credited gunfire recording. The wind combines the credited field recording with a second wind layer. None of its four analysis windows leaned synthetic.
