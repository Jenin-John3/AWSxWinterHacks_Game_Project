# Running Whiteout

[**Play the current release**](https://whiteout-heisenet.campusdrop-fft26.workers.dev/) · [Server health](https://whiteout-heisenet.campusdrop-fft26.workers.dev/health) · [Field manual](https://whiteout-heisenet.campusdrop-fft26.workers.dev/how-to-play/)

## The live site

The game runs on a dedicated Cloudflare Worker called `whiteout-heisenet`. Each public outpost and private room has its own Durable Object. A match runs the AWS open-source Cedar engine on the server. The address has no scheduled tunnel expiry and works when the development laptop is off. Unity, Blender, a paid domain and personal AWS credentials are unnecessary for play.

The deployment uses the Workers Free plan and SQLite-backed Durable Objects. No billing upgrade or automatic switch to paid services is part of the code. Providers can change terms and limits. On the free plan, reaching a daily limit can stop online play until the quota resets at 00:00 UTC. Traffic from other applications on the same account may also consume quota. See [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

Static game files are cached by a service worker. A returning visitor whose browser kept the cache can practise offline against bots without the host, camera or pose model. If a public match drops, the client labels local practice and starts a fresh local game. It does not transfer an online score. Camera duels require an active connection.

## Publishing updates

Use a recent Node release supported by the [cf CLI](https://developers.cloudflare.com/). Install dependencies, test and build first. Check the target Worker name in [cloudflare.config.ts](../cloudflare.config.ts) and confirm the signed-in account is the intended one. These commands are for the deployment owner. A fork should use a different Worker name, canonical URL and share links.

```sh
npm ci
npm test
npm run build
cf accounts subscriptions get
cf deploy --dry-run
cf deploy --prebuilt
```

The last command publishes the prebuilt Worker. Do not publish if the build fails. The site is independent of GitHub pushes. After deployment, visit `/health` and use [the browser checks](../README.md#build-and-test) with `WHITEOUT_URL` set to the HTTPS origin. An open game can finish on the previous service worker. Close every tab and reopen to pick up the new cached build.

## AWS options

The [student welcome reward](https://builder.aws.com/content/3I1qkUtKhwU6K1VaGkfYRwtbz3o) gives access to AWS Skill Builder training, hands-on labs and exam preparation. AWS service credits are a separate reward. Use the subscription to learn about access control, WebSockets, hosting and cost monitoring. It does not fund this Worker or require a change to the game when it expires. Check [AWS Free Tier terms](https://aws.amazon.com/free/free-tier-faqs/) for time limits before relying on any separate cloud offer.

### Optional Node bundle

These commands only build and test a ZIP locally. They do not sign in to an account, upload files, create infrastructure or consume credits.

```sh
npm run package:server
npm run test:package
```

The ZIP at `.local/whiteout-node.zip` contains the compiled web app and pose model, server, policy, shared game logic, Procfile and a lockfile for the two server packages. The test unpacks it outside the checkout, installs its production packages, checks the engine and runs all three browser tests against that copy. It requires npm, Chrome, FFmpeg and internet access to fetch the packages and any missing test fixture.

A host can unpack the bundle, run `npm ci --omit=dev` and `npm start`, and supply `PORT` and `HOST`. The default is loopback port 4173. Use one Node process behind a trusted HTTPS reverse proxy. Preserve the incoming Host, Origin and WebSocket upgrade headers. Rooms are in that process’s memory. Multiple independent instances would split players, and a restart ends active rounds.

The ZIP follows the [AWS Elastic Beanstalk source bundle format](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/applications-sourcebundle.html) for a [Node environment](https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/create_deploy_nodejs.container.html). If funded separately, a test deployment needs a compatible Node version, one app instance, a matching proxy port, health path `/health`, and HTTPS with WebSocket support. Test camera access and both modes before sharing a different URL. A [load balancer can forward WebSockets](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-listeners.html). [Underlying resources can incur charges](https://aws.amazon.com/elasticbeanstalk/pricing/). A budget alert is not a spending cap. There is no automatic cloud deployment or credit-triggered migration.

## Development links

`Play Whiteout.cmd` opens the existing public site. To test a private development build, use `npm run build` and `npm start`. For an optional short-lived public HTTPS link to that build, use `npm run phone` with an OpenSSH client. This deliberately starts a Pinggy tunnel. Anyone with that temporary address can access the compiled game while the terminal and laptop stay on. Stop it with Ctrl+C and keep that address out of submissions.

## Discoverability

The landing page has a canonical URL, social preview and game metadata. The [sitemap](https://whiteout-heisenet.campusdrop-fft26.workers.dev/sitemap.xml) also lists the illustrated manual. Room links use fragments to keep codes out of ordinary page URLs sent to the web server. For indexing feedback, the site owner can verify a URL-prefix property in [Google Search Console](https://search.google.com/search-console/) and submit the sitemap. Search engines decide whether and where to rank the site. [Google’s SEO guidance](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) explains the limits.
