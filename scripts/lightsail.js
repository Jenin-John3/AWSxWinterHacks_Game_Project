import { isIPv4 } from "node:net";
import { strToU8, zipSync } from "fflate";
import { origin } from "../server/origins.js";

// One dedicated host. No API calls, IAM credentials or user-specific defaults.
export function lightsailConfig(ip, frontend) {
  if (typeof ip !== "string" || !isIPv4(ip))
    throw Error(
      "Provide the static Lightsail IPv4 address, without a URL or port.",
    );
  const backend = "https://" + ip;
  const site =
    frontend === undefined ? backend : origin(frontend, "Public game URL");
  if (!site.startsWith("https://"))
    throw Error("The public game must use HTTPS.");
  const allowed = site === backend ? "" : site;

  const service = `[Unit]
Description=Whiteout game server
After=network.target

[Service]
Type=simple
DynamicUser=yes
WorkingDirectory=/opt/whiteout
ExecStart=/opt/whiteout/node /opt/whiteout/server/index.js
Environment=NODE_ENV=production
Environment=HOST=127.0.0.1
Environment=PORT=4173
Environment="WHITEOUT_CLIENT_ORIGINS=${allowed}"
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
PrivateTmp=yes
ProtectHome=yes
ProtectSystem=strict
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
CapabilityBoundingSet=
RestrictSUIDSGID=yes

[Install]
WantedBy=multi-user.target
`;

  const http = `server {
    listen 80;
    server_name ${ip};
    access_log off;
    location ^~ /.well-known/acme-challenge/ {
        root /var/www/whiteout;
        try_files $uri =404;
    }
    location / { return 301 ${backend}$request_uri; }
}
`;

  // Preserve the upgrade and browser Origin. Pin Host to the configured
  // public IP, so the backend never derives it from an arbitrary header.
  const https =
    http +
    `
map $http_upgrade $whiteout_connection {
    default upgrade;
    '' close;
}
server {
    listen 443 ssl;
    server_name ${ip};
    ssl_certificate /etc/letsencrypt/live/${ip}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${ip}/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    access_log off;

    location / {
        proxy_pass http://127.0.0.1:4173;
        proxy_http_version 1.1;
        proxy_set_header Host ${ip};
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $whiteout_connection;
        proxy_set_header X-Forwarded-Proto https;
        proxy_read_timeout 90s;
        proxy_send_timeout 90s;
    }
}
`;

  return { ip, backend, site, http, https, service };
}

export function lightsailBundle({ ip, http, https, service }, runtime) {
  return zipSync({
    "ipv4.txt": strToU8(ip + "\n"),
    "whiteout.service": strToU8(service),
    "nginx-http.conf": strToU8(http),
    "nginx-https.conf": strToU8(https),
    "whiteout-node.zip": [runtime, { level: 0 }],
  });
}
