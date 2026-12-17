# Publish Whiteout

**Team Heisenet · Monish R and Jenin John S** · [Local development and Git handoff](monish.md)

The original demo ran on Cloudflare Workers and Durable Objects. This checkout contains a separate AWS Lightsail package and a Vercel build. No new production address is assumed. The initial demo, provider permissions and accounts are independent of these instructions. No cloud sign-in is needed for a local build.

| Deployment | Game link | AR Royale, camera duels and public arena |
| --- | --- | --- |
| Vercel preview, no match origin | Vercel | Local bots and loadout only |
| AWS alone | HTTPS on the Lightsail static IP | One Node server on AWS serves the game and live rooms |
| Vercel + AWS | Stable Vercel production address | The browser opens secure WebSockets directly to the same AWS server |

**Suggested split** · Monish can develop on a fork and run the Vercel project. The AWS account owner controls the instance and costs. The only values to exchange are two public HTTPS origins. Never put credentials, SSH keys, account sessions or API tokens in Git, Vercel frontend variables or chat.

Whiteout runs Cedar 4.16.0 on the match server. One Node process owns all rooms in memory. Restarting it ends active rounds. Keep one process until game state and messages are shared across instances. [Vercel supports WebSockets](https://vercel.com/docs/functions/websockets), but two players may reach different function instances and connections have a duration limit. The single game server keeps the current room logic intact. Neither deployment requires a player to keep a laptop running.

## 1. Decide on cost before creating anything

- [AWS Free Tier credits can cover Lightsail](https://aws.amazon.com/free/compute/lightsail/). Check the actual account plan, eligible services, remaining balance and expiry in [AWS Billing](https://console.aws.amazon.com/billing/home#/credits). The Skill Builder subscription is separate training access.
- The [1 GB Linux bundle with public IPv4](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html) lists US$7 per month. Six full months at that base rate would use US$42. Region, data overages, snapshots, unattached addresses, taxes and other services can affect the total. Confirm the price shown in the console.
- The [AWS Free account plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) closes after six months or when its credits run out, whichever happens first. A Paid plan can charge for uncovered usage. Stay on Free for a zero-out-of-pocket trial. Stop if the console requires upgrading or the listed terms do not match your budget. [Budget alerts](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) warn of costs and do not cap them.
- No automatic migration happens at expiry. To keep a practice link, remove the Vercel match variable and redeploy the frontend before retiring the server. To keep live play, first move the single Node service to another funded host and retest. [Lightsail bills even stopped instances](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-frequently-asked-questions-faq-billing-and-account-management.html). When finished, preserve anything needed, delete the dedicated instance, remove any unwanted snapshots and release unused static IPs. Confirm the billing dashboard.
- Check [Vercel Hobby terms](https://vercel.com/legal/terms) and [limits](https://vercel.com/docs/plans/hobby) for a personal, noncommercial preview. Recheck the plan before a commercial launch.

## 2. Optional Vercel frontend

1. [Fork the project](https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project/fork) and [import your fork on Vercel](https://vercel.com/new). Grant access only to that repository. Use the root with [vercel.json](../vercel.json), Node 24.x, `npm ci`, `npm run build:vercel` and output `dist`. [Vercel GitHub integration](https://vercel.com/docs/git/vercel-for-github)
2. Leave `WHITEOUT_MATCH_URL` unset. Deploy and open the production alias. Check **Local arena** and bot play. Online buttons are disabled in this build and its pages request no indexing.
3. Copy the exact production origin, including `https://` and excluding any path. Give it to the AWS owner. Use this stable origin for both phones. A branch preview or an individual build URL is a different origin.
4. After the owner completes steps 3–5, set **Production** `WHITEOUT_MATCH_URL` to the public AWS origin, e.g. `https://203.0.113.10` with the actual IP. Redeploy. The client derives `wss://` and the correct room path. Do not add a path, token, wildcard, `/match` or port 4173. Leave Preview unconfigured.

The canonical site uses [VERCEL_PROJECT_PRODUCTION_URL](https://vercel.com/docs/environment-variables/system-environment-variables) or an explicit public `WHITEOUT_SITE_URL`. When changing the production domain, also update the AWS allowlist and retest. An origin check limits ordinary browser connections. It does not authenticate players.

## 3. Build one local AWS package

The AWS owner can use a fresh, dedicated **Ubuntu 24.04 LTS x86-64** Lightsail instance, ideally near the players, e.g. Mumbai. [Attach a static IPv4](https://docs.aws.amazon.com/lightsail/latest/userguide/lightsail-create-static-ip.html) first. In the [firewall](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-editing-firewall-rules.html), allow public TCP 80 and 443. Restrict SSH port 22 to the operator's address. Keep 4173 closed and check IPv6 rules too.

Run on the development machine after `npm ci` and `npm test`. Replace the documentation-only addresses. **Choose one** command.

```sh
# AWS only
npm run aws:prepare -- 203.0.113.10

# Or Vercel frontend with AWS matches
npm run aws:prepare -- 203.0.113.10 https://play.example
```

The command writes `.local/whiteout-lightsail.zip` and prints its SHA-256. It never uploads files or calls the AWS API. It includes the static IP, systemd unit, two Nginx configs and the same `whiteout-node.zip` exercised by `npm run test:package`. The inner archive contains only the built game, runtime code, Cedar rules and package files. The only production dependencies are `ws` and `@cedar-policy/cedar-wasm`. To test the complete split locally with Chrome and FFmpeg, use `npm run test:split`.

## 4. Install on the dedicated instance

The account owner performs the following steps. Review the [SSH setup](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-ssh-using-terminal.html), keep the private key outside the project and verify the instance identity. Run from the local repo with the real key path and IP.

```sh
scp -i /path/to/your-key.pem .local/whiteout-lightsail.zip ubuntu@203.0.113.10:~/whiteout-lightsail.zip
ssh -i /path/to/your-key.pem ubuntu@203.0.113.10
```

The remaining commands in steps 4–5 run **on Ubuntu**. Use a fresh directory. Stop on errors. Compare the first checksum with the local one before extracting.

```sh
sha256sum ~/whiteout-lightsail.zip
sudo apt-get update
sudo apt-get install -y curl ca-certificates xz-utils unzip nginx snapd
mkdir -p ~/whiteout-install
cd ~/whiteout-install
unzip ~/whiteout-lightsail.zip
IP="$(cat ipv4.txt)"
echo "$IP"
unzip whiteout-node.zip -d runtime
```

Use the pinned [Node.js 24.24.0 Linux x64 checksum](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt). Verify it before extracting. Use a current supported patch and its matching published checksum when upgrading.

```sh
NODE=node-v24.24.0-linux-x64
curl -fsSLO "https://nodejs.org/dist/v24.24.0/$NODE.tar.xz"
echo "e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17  $NODE.tar.xz" | sha256sum -c - && tar -xJf "$NODE.tar.xz"
export PATH="$PWD/$NODE/bin:$PATH"
node --version
(cd runtime && npm ci --omit=dev --ignore-scripts --no-fund --no-audit)
sudo install -d -m 755 /opt/whiteout
sudo cp -R runtime/. /opt/whiteout/
sudo install -m 755 "$NODE/bin/node" /opt/whiteout/node
sudo install -m 644 whiteout.service /etc/systemd/system/whiteout.service
sudo systemctl daemon-reload
sudo systemctl enable --now whiteout
curl -fsS --retry 8 --retry-connrefused http://127.0.0.1:4173/health
```

Expect `{"game":"Whiteout","engine":"Cedar 4.16.0"}`. The service runs as a [dynamic, unprivileged systemd user](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html). Keep the installation readable by that user and writable only by root. For a failed start, inspect `sudo journalctl -u whiteout -n 40`.

## 5. HTTPS for phone cameras and live rooms

[Let's Encrypt IP certificates](https://letsencrypt.org/2026/03/11/shorter-certs-certbot) avoid a purchased domain. IP certificates last **six days**. Install [Certbot](https://certbot.eff.org/instructions?os=snap&ws=nginx) version 5.4 or later, keep port 80 available for renewal and verify the renewal timer and Nginx reload hook. This setup assumes a fresh server with no competing HTTPS host.

```sh
cd ~/whiteout-install
IP="$(cat ipv4.txt)"
sudo snap install --classic certbot
/snap/bin/certbot --version
sudo install -d -m 755 /var/www/whiteout
sudo install -m 644 nginx-http.conf /etc/nginx/conf.d/whiteout.conf
sudo nginx -t && sudo systemctl reload nginx
sudo /snap/bin/certbot certonly --webroot --webroot-path /var/www/whiteout --preferred-profile shortlived --ip-address "$IP" --cert-name "$IP" --deploy-hook "systemctl reload nginx"
sudo install -m 644 nginx-https.conf /etc/nginx/conf.d/whiteout.conf
sudo nginx -t && sudo systemctl reload nginx
sudo /snap/bin/certbot renew --dry-run --run-deploy-hooks
systemctl list-timers --all | grep certbot
curl -fsS "https://$IP/health"
```

Complete Certbot's account prompts yourself. Confirm the live certificate path matches the IP in `nginx-https.conf` and renewal is scheduled. [Nginx forwards WebSocket upgrades](https://nginx.org/en/docs/http/websocket.html) to loopback. The `WHITEOUT_CLIENT_ORIGINS` entry in the generated service permits the chosen Vercel origin in addition to the AWS site. Do not allow arbitrary previews. If using Vercel, finish step 2 now.

## 6. Verify before sharing a link

- Check the public AWS `/health` from another network with normal TLS verification. On Vercel, use the AWS origin for health. Confirm the production frontend shows **AR Royale** and **Global arena**. If a cached preview remains, close all game tabs and reopen the production address.
- Keep the site and server on matching builds. Allow camera and geolocation for the site itself. Forward WebSocket upgrades for /ground/ as well as /match and /arena/.
- Check AR Royale on real phones outdoors. Host solo and teams, try both landscape grips, join by QR and check map updates, lost GPS, team changes, elimination and winner screens. Only play with consenting participants. Browser tests use synthetic fixes and cameras.
- Test the camera duel on two real phones in landscape. Phone A creates a room. Phone B scans the QR or enters the code. Test camera consent, ready, a shielded hit and rematch. Try the global arena separately and check it never asks for a camera.
- From your local repo with Chrome and FFmpeg, run `npm run verify:release -- https://play.example https://203.0.113.10` with **your** real game and server origins. For AWS-only, supply only the AWS origin. Do this on a deployment you control before inviting players. The command checks the canonical page, TLS, Cedar health, AR Royale with simulated GPS, camera duel, public arena, reconnect and offline play. It opens real connections. Only a passing run writes a new link and QR in the printed `.local/release/` folder. The QR opens the main menu without a room code. Replace the old QR in the edit manually.
- Confirm the game origin, QR and `/how-to-play/` agree. Use that origin in the final video, README and submission. Keep the original demo available until both phones have passed. The production sitemap is at `/sitemap.xml` when an origin is set. [Search Console](https://search.google.com/search-console/) can request indexing. Ranking is up to search engines.

## Development and fallback

`npm run package:server` builds the portable ZIP without Lightsail configuration. Any compatible single Node host can unpack it and run `npm ci --omit=dev --ignore-scripts` and `npm start` behind HTTPS. The default is `127.0.0.1:4173`. A new release should be staged separately, checked, and switched between rounds. Keep a known-good copy for rollback. Server restarts end active matches.

`Play Whiteout.cmd` runs a local Windows build. For an optional, short public HTTPS test, run `npm run build` then `npm run phone` with OpenSSH. That command explicitly opens a temporary Pinggy tunnel to the built game. Anyone with the link can connect until the session ends. Stop with Ctrl+C. Keep temporary links out of the submission.

When disconnected, an already cached game can still run bot practice while the browser retains its files. Private duels and shared arena scores need the live match server.
