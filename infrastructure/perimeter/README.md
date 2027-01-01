# Phase 19 — Network perimeter

**Prepared for staging.** No provider, DNS, cluster, billing or enforcement changes have been made. This design assumes a dedicated Kubernetes namespace with Cilium and a single public hostname. Local development keeps its existing URLs. The renderer is offline and never needs an API token.

## Prepare the edge

Run from this directory with Python 3. Supply the hostname, IdP UUID and an existing, narrowly scoped Cloudflare Access administrator group UUID. The examples use shell variables for non-secret identifiers. Use fresh output directories for each review.

```sh
python render.py --host "$HOSTNAME_FQDN" --idp "$IDP_ID" --group "$ADMIN_GROUP_ID" --out rendered/access
```

1. Use an isolated staging hostname. Review `access.json` as the body for an account-level [self-hosted Access application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/). Apply through an authorized operator. Protect both `/admin` and `/api/v1/admin`, including children. Check for more specific Access applications and remove conflicting bypasses before exposing the hostname. Restrict the group to named operators. Require [IdP-reported MFA](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/mfa-requirements/) with a supported provider that sends the MFA claim. Test denial without it. If unsupported, leave the gateway closed pending an equivalent verified MFA policy.
2. Create or select a locally managed Cloudflare Tunnel, then obtain its UUID, the Access team slug and application AUD. Keep the tunnel credential in a secret manager. The renderer takes only the identifiers.

```sh
python render.py --host "$HOSTNAME_FQDN" --team "$TEAM" --tunnel "$TUNNEL_ID" \
  --audience "$ACCESS_AUD" --out rendered/staging
```

3. Configure the [WAF managed phase](https://developers.cloudflare.com/waf/managed-rules/deploy-api/) on staging. Inspect the existing zone entry point and ruleset IDs first. Preserve unrelated rules. Never replace the entire zone ruleset.
   - **Free zone** — Verify the Free Managed Ruleset in the zone. If missing, pass `--free-ruleset` with its verified zone ruleset ID on a fresh render. The output is a disabled execute-rule draft. Never duplicate an existing deployment or disable an existing protection.
   - **Existing entitlement only** — Add `--managed-log` instead to generate two host-scoped execute rules. The Cloudflare Managed Ruleset logs matches. The [OWASP policy](https://developers.cloudflare.com/waf/managed-rules/reference/owasp-core-ruleset/configure-api/) uses PL1 and logs the final score rule at 40. Confirm the current final rule ID and that the account supports log overrides before applying. Keep payload logging off. If unsupported, keep drafts offline and use a dedicated isolated staging zone. Do not upgrade the plan. [Managed ruleset availability](https://developers.cloudflare.com/waf/managed-rules/#availability).
4. Enable HTTPS redirects and bypass caching for `/api/*` and `/admin*`. Retain Cloudflare's [automatic DDoS protection](https://developers.cloudflare.com/ddos-protection/) and review existing exceptions. Disable Pseudo IPv4 overwrite and preserve CF-Connecting-IP. Do not allow Workers or other routes to spoof visitor addresses. Keep the proxied `dns.json` CNAME as the only public route. Publish it last, after private connectivity and gate checks. Remove any public A/AAAA origin records and alternate ingress, and deny public inbound traffic at the cloud firewall, including IPv6.

## Private runtime

- Reserve a dedicated `mindfulstep` namespace on a Cilium cluster with L7 proxy, TLS SNI enforcement, DNS proxy, standard CoreDNS labels and cluster domain `cluster.local`. Use encrypted pod networking. Restrict pod creation, label changes, exec, port forwarding and secret access to trusted operators. No host networking, host ports, public Services or alternate Ingress. Verify that no other policy adds egress or ingress grants. NetworkPolicy alone cannot protect a compromised node.
- Validate `network.json` and `internal.json` with `kubectl apply --dry-run=server -f FILE` on staging. Apply network policies before starting workloads. Use the exact pod label `mindfulstep.io/service` with values `edge`, `spring`, `fastapi`, or `mysql`. Set pod DNS option `ndots: "1"`. The internal manifest defines ClusterIP services and two non-secret ConfigMaps. Import `spring-perimeter` and `fastapi-perimeter` via envFrom in their respective deployments. Keep one Spring replica while sessions and in-memory quotas are process-local.
- Mount only the built React files at `/srv/mindfulstep` in Nginx with the real IP module. Include `mindfulstep.conf` inside its HTTP block and remove the default site. Run [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/origin-parameters/#access) as a sidecar in the same edge pod with `config.yml` and read-only `/run/secrets/cloudflared/credentials.json`. Use a patched version with ingress URL normalization enabled. The connector validates the Access signature and audience before using port 8182. The public listener on 8181 rejects admin requests. Neither port is exposed as a Service.
- Generate 32 random bytes in the secret manager, encoded as 64 lowercase hexadecimal characters. Inject this value as `ADMIN_GATEWAY_SECRET` in Spring and template **only** the line `8182 <same-hex-value>;` into the Nginx secret mount `/run/secrets/mindfulstep/admin.map`. Rotate both together. Do not run `nginx -T` or log request headers. Set `EDGE_PROXY_IP_PATTERN` to an anchored Java regex for the trusted proxy pod IPs on a reserved edge range. Never trust arbitrary senders. Use both `prod,perimeter` profiles and check the active profiles at startup. Spring independently requires its own administrator session and CSRF on changes.
- Configure JDBC for `mysql.mindfulstep.svc.cluster.local:3306` with `sslMode=VERIFY_IDENTITY`, trusted CA and matching certificate. Keep runtime and migration accounts separate. Use the existing DB schema. Configure the same internal `AI_SERVICE_API_KEY` only in Spring and FastAPI. Supply YouTube and mail secrets only to Spring, Gemini secrets only to FastAPI. Start FastAPI with `uvicorn app.main:app --host 0.0.0.0 --port 8000 --limit-concurrency 24 --timeout-keep-alive 5 --no-access-log` inside its private pod. Apply pod CPU/memory limits appropriate to staging capacity.

| Source | Permitted destinations |
| --- | --- |
| Edge | Spring 8080, Cloudflare tunnel regions TCP 7844, team Access signing keys HTTPS 443 |
| Spring Boot | FastAPI 8000, MySQL 3306, youtube.googleapis.com HTTPS 443, smtp.gmail.com STARTTLS 587 |
| FastAPI | generativelanguage.googleapis.com HTTPS 443 |
| MySQL | No initiated outbound connections |

[Cilium DNS policies](https://docs.cilium.io/en/stable/security/dns/) update allowed addresses from DNS answers. DNS is restricted to the listed names via CoreDNS. HTTPS also requires [matching SNI](https://docs.cilium.io/en/stable/security/policy/layer4/). SMTP uses DNS-derived IPs and Spring certificate checks. Recheck [tunnel service names](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-with-firewall/) and provider changes before updating exact allowlists. Browser-side video and image requests do not require server egress.

## Staging acceptance

1. Run `python -m unittest discover -s infrastructure/perimeter` from the repository root. In the target images run `nginx -t` and `cloudflared tunnel --config /etc/cloudflared/config.yml ingress validate`. Confirm the admin URL and admin API select 8182, ordinary routes select 8181 and unknown hosts return 404.
2. Build the frontend with `VITE_APP_ENV=production` and `VITE_API_BASE_URL=https://HOST/api/v1`. Build the extension with `MINDFULSTEP_API_BASE_URL=https://HOST/api/v1` and `MINDFULSTEP_WEB_URL=https://HOST`. Substitute the same hostname everywhere. Check login, CSRF, logout, deep links, extension linking, consent, deduplicated sync, withdrawal, Gemini and YouTube calls, and external mail using synthetic accounts.
3. Confirm direct external access to all origins fails. Check Access denial without MFA, denial with a regular Spring user, and success for an authorized administrator after both sign-ins. Confirm the internal admin API rejects a session without the gateway credential. Verify DNS rotation, allowed provider connections, and denial of an unrelated test destination using cluster flow logs without recording secrets.
4. Review Cloudflare security events using approved provider test fixtures and normal workflows. Inspect Nginx dry-run statuses, validate client IP separation, and check the 2 MiB body limit against the largest supported workspace. Only after staging acceptance, promote reviewed WAF actions and turn off both Nginx dry-run flags. Keep a reviewed rollback copy of the previous rules and proxy config. If the gate fails, withdraw the tunnel route and restore the previous private configuration. Never expose the origin to work around an outage.
