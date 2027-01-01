"""Write review-only edge and network policy files. Never contact a provider."""
import argparse
import json
from pathlib import Path
import re
import uuid

ROOT = Path(__file__).resolve().parent
NAMESPACE = "mindfulstep"
DOMAIN = NAMESPACE + ".svc.cluster.local"
LABEL = "mindfulstep.io/service"
REGIONS = ["region1.v2.argotunnel.com", "region2.v2.argotunnel.com"]
ADMIN = ["/admin", "/api/v1/admin"]


def access(host, idp, group):
    return {
        "name": "MindfulStep administrators", "type": "self_hosted",
        "domain": host + ADMIN[0],
        "destinations": [{"type": "public", "uri": host + path} for path in ADMIN],
        "allowed_idps": [idp], "session_duration": "1h", "http_only_cookie_attribute": True,
        "policies": [{"name": "Administrators with IdP MFA", "decision": "allow", "precedence": 1,
                      "include": [{"group": {"id": group}}],
                      "require": [{"auth_method": {"auth_method": "mfa"}}]}],
    }


def tunnel(host, team, tunnel_id, audience):
    return {
        "tunnel": tunnel_id, "credentials-file": "/run/secrets/cloudflared/credentials.json",
        "protocol": "http2", "no-autoupdate": True, "metrics": "127.0.0.1:2000",
        "ingress": [
            {"hostname": host, "path": "^/(admin|api/v1/admin)(/.*)?$",
             "service": "http://127.0.0.1:8182",
             "originRequest": {"access": {"required": True, "teamName": team, "audTag": [audience]}}},
            {"hostname": host, "service": "http://127.0.0.1:8181"},
            {"service": "http_status:404"},
        ],
    }


def managed_rules(host):
    # Individual execute rules for an entitled zone. Never replace the zone entry point.
    def rule(name, identifier, overrides):
        return {"description": "MindfulStep staging " + name, "action": "execute",
                "expression": f'(http.host eq "{host}")', "enabled": True,
                "action_parameters": {"id": identifier, "overrides": overrides}}
    return [
        rule("Cloudflare Managed", "efb7b8c949ac4650a09736fc376e9aee", {"action": "log"}),
        rule("OWASP PL1", "4814384a9e5d4991b9815dcfc25d2f1f", {
            "categories": [{"category": f"paranoia-level-{i}", "enabled": False} for i in (2, 3, 4)],
            "rules": [{"id": "6179ae15870a4bb7b2d480d4843b323c",
                       "action": "log", "score_threshold": 40, "enabled": True}],
        }),
    ]


def runtime(host):
    origin = "https://" + host
    spring = "http://spring." + DOMAIN + ":8080"
    env = {
        "spring": {"SPRING_PROFILES_ACTIVE": "prod,perimeter", "CORS_ALLOWED_ORIGINS": origin,
                   "PASSWORD_RESET_URL": origin + "/reset-password",
                   "AI_SERVICE_BASE_URL": "http://fastapi." + DOMAIN + ":8000",
                   "SMTP_HOST": "smtp.gmail.com", "SMTP_PORT": "587",
                   "SMTP_STARTTLS_ENABLED": "true", "SMTP_STARTTLS_REQUIRED": "true"},
        "fastapi": {"APP_ENV": "production", "HOST": "0.0.0.0", "PORT": "8000",
                    "BACKEND_BASE_URL": spring, "CORS_ALLOWED_ORIGINS": spring},
    }
    items = [{"apiVersion": "v1", "kind": "ConfigMap",
              "metadata": {"namespace": NAMESPACE, "name": name + "-perimeter"}, "data": data}
             for name, data in env.items()]
    for name, number in (("spring", 8080), ("fastapi", 8000), ("mysql", 3306)):
        items.append({"apiVersion": "v1", "kind": "Service",
                      "metadata": {"name": name, "namespace": NAMESPACE},
                      "spec": {"type": "ClusterIP", "selector": {LABEL: name},
                               "ports": [{"port": number, "targetPort": number, "protocol": "TCP"}]}})
    return {"apiVersion": "v1", "kind": "List", "items": items}


def policies(team):
    def selector(name):
        return {"matchLabels": {LABEL: name}}

    def port(number, protocol="TCP"):
        return {"ports": [{"port": str(number), "protocol": protocol}]}

    def peer(direction, service, number):
        return {direction + "Endpoints": [selector(service)], "toPorts": [port(number)]}

    def external(names, number):
        target = port(number)
        if number == 443:
            target["serverNames"] = names
        return {"toFQDNs": [{"matchName": name} for name in names], "toPorts": [target]}

    def dns(names):
        return {"toEndpoints": [{"matchLabels": {"k8s:io.kubernetes.pod.namespace": "kube-system",
                                                  "k8s:k8s-app": "kube-dns"}}],
                "toPorts": [{**port(53, "ANY"), "rules": {"dns": [{"matchName": n} for n in names]}}]}

    def policy(name, ingress, egress, extra_dns=()):
        if egress:
            names = list(extra_dns) + [fqdn["matchName"] for item in egress for fqdn in item.get("toFQDNs", [])]
            egress = [dns(names), *egress]
        return {"apiVersion": "cilium.io/v2", "kind": "CiliumNetworkPolicy",
                "metadata": {"name": name, "namespace": NAMESPACE},
                "spec": {"endpointSelector": selector(name), "ingress": ingress, "egress": egress}}

    deny = {"apiVersion": "networking.k8s.io/v1", "kind": "NetworkPolicy",
            "metadata": {"name": "default-deny", "namespace": NAMESPACE},
            "spec": {"podSelector": {}, "policyTypes": ["Ingress", "Egress"]}}
    return {"apiVersion": "v1", "kind": "List", "items": [
        deny,
        policy("edge", [], [peer("to", "spring", 8080), external(REGIONS, 7844),
                            external([team + ".cloudflareaccess.com"], 443)],
               ["spring." + DOMAIN, "_v2-origintunneld._tcp.argotunnel.com"]),
        policy("spring", [peer("from", "edge", 8080)],
               [peer("to", "mysql", 3306), peer("to", "fastapi", 8000),
                external(["youtube.googleapis.com"], 443), external(["smtp.gmail.com"], 587)],
               ["mysql." + DOMAIN, "fastapi." + DOMAIN]),
        policy("fastapi", [peer("from", "spring", 8000)],
               [external(["generativelanguage.googleapis.com"], 443)]),
        policy("mysql", [peer("from", "spring", 3306)], []),
    ]}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--host", required=True)
    p.add_argument("--team")
    for name in ("tunnel", "idp", "group"):
        p.add_argument("--" + name, type=uuid.UUID)
    p.add_argument("--audience")
    p.add_argument("--managed-log", action="store_true", help="prepare optional paid-plan log rules")
    p.add_argument("--free-ruleset", help="Free Managed Ruleset ID from the target zone")
    p.add_argument("--out", type=Path, default=ROOT / "rendered")
    args = p.parse_args()
    label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
    if len(args.host) > 253 or not re.fullmatch(rf"{label}(?:\.{label})+", args.host):
        p.error("Use a bare lowercase application hostname.")
    if any((args.team, args.tunnel, args.audience)) and not (
            args.tunnel and re.fullmatch(label, args.team or "") and re.fullmatch("[a-f0-9]{64}", args.audience or "")):
        p.error("Supply team, tunnel UUID and Access audience together.")
    if not (args.idp and args.group) and not args.audience:
        p.error("Supply the identity provider and Access group UUIDs to prepare the Access application.")
    if bool(args.idp) != bool(args.group):
        p.error("Both identity provider and Access group are required.")
    if args.free_ruleset and (args.managed_log or not re.fullmatch("[a-f0-9]{24}dfb893ba", args.free_ruleset)):
        p.error("Use the Free Managed Ruleset ID alone, without --managed-log.")
    args.out.mkdir(parents=True, exist_ok=False)

    def write(name, obj):
        (args.out / name).write_text(json.dumps(obj, indent=2) + "\n", encoding="utf-8")

    if args.idp:
        write("access.json", access(args.host, str(args.idp), str(args.group)))
    if args.free_ruleset:
        # Free zones may already have the ruleset active. Never change existing rules.
        write("free-review.json", {"description": "MindfulStep Free Managed Ruleset review",
                                   "action": "execute", "action_parameters": {"id": args.free_ruleset},
                                   "expression": f'(http.host eq "{args.host}")', "enabled": False})
    if args.managed_log:
        for name, rule in zip(("managed", "owasp"), managed_rules(args.host)):
            write(name + "-log.json", rule)
    if args.audience:
        # JSON is a YAML subset accepted by the cloudflared configuration loader.
        write("config.yml", tunnel(args.host, args.team, str(args.tunnel), args.audience))
        write("network.json", policies(args.team))
        write("internal.json", runtime(args.host))
        nginx = (ROOT / "nginx.conf.template").read_text(encoding="utf-8")
        (args.out / "mindfulstep.conf").write_text(nginx.replace("__HOST__", args.host), encoding="utf-8")
        write("dns.json", {"type": "CNAME", "name": args.host, "proxied": True,
                           "content": f"{args.tunnel}.cfargotunnel.com", "ttl": 1})


if __name__ == "__main__":
    main()
