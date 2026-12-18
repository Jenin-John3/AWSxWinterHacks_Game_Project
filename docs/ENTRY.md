# Winter Akhada · A wrestling ring on your desk

**Brrcade for Android · Team Heisenet · Jenin John S and Monish R**

## Short description

Two friends wrestle on a desk. Everyone else gets a snowball. Dodge it, guard or race for the last warm patch of chai.

## Project write-up

On a cold morning between classes, ten minutes is barely enough to get to the field. A desk, a few phones and a cheering section can still give friends a match worth talking about.

We built Winter Akhada in Unity for Android. The host puts a miniature wrestling mat on a desk. Friends join by code and mark the same two corners of an object such as a book. Each phone uses five shared measurements to place its own view. Camera images stay off the match server. Anyone can choose a camera-free 3D view, even when friends are using AR.

Mirchi and Kullu trade punches, grapple and slam. Both players can agree to bring weapons. As ice spreads, spectators can throw snow at a fighter with one tap. A hit costs six stamina and no health. Dodge the warning or step onto hot chai to stay safe. Three cheers widen the warm spot for both fighters.

## How we use AWS

The server runs AWS open-source Cedar. It denies a spectator control of a fighter, then allows that spectator to throw when the target is ready. The in-game panel shows both decisions. Nine policies also govern actions such as starting a bout and voting for a rematch. Cloudflare hosts the referee, which runs combat and decides the result.

## Evidence and limits

The demo shows a Galaxy S24 placement test on an earlier build, Android emulation and three independent Unity clients in one hosted match. The shared desk is an XR simulation. We still need to measure physical alignment and retest reported OnePlus drift. [Test report](TESTING.md)

## AI assistance

We used OpenAI Codex for software engineering, visual design, original art and audio scripts, debugging, tests, documentation and demo production. The practice rival runs local game logic. [Credits and licences](CREDITS.md)

## Links for reviewers

- [Public source and build instructions](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project)
- [Nine Cedar policies](../Relay/permissions.mjs) and [the room that enforces them](../Relay/room.mjs)
- [Cedar on the official AWS open-source list](https://www.wemakedevs.org/aws/winter)
- [Two-phone setup](PLAYTEST.md) and [camera privacy](PRIVACY.md)
