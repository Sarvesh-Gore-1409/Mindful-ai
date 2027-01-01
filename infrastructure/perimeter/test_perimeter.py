"""Offline contract checks. These do not claim provider or cluster enforcement."""
import json
import re
import subprocess
import sys
import tempfile
import unittest
import uuid
from pathlib import Path

import render


class PerimeterTest(unittest.TestCase):
    def setUp(self):
        self.host = "app.example.test"
        self.team = "example"
        self.ids = [str(uuid.uuid4()) for _ in range(3)]

    def test_access_paths_and_tunnel(self):
        app = render.access(self.host, *self.ids[:2])
        self.assertEqual(app["allowed_idps"], [self.ids[0]])
        policy, = app["policies"]
        self.assertEqual(policy["decision"], "allow")
        self.assertEqual(policy["include"], [{"group": {"id": self.ids[1]}}])
        self.assertEqual(policy["require"], [{"auth_method": {"auth_method": "mfa"}}])
        self.assertEqual([a["uri"] for a in app["destinations"]],
                         [self.host + "/admin", self.host + "/api/v1/admin"])
        audience = "a" * 64
        private, public, default = render.tunnel(self.host, self.team, self.ids[2], audience)["ingress"]
        self.assertEqual(private["originRequest"]["access"],
                         {"required": True, "teamName": self.team, "audTag": [audience]})
        self.assertEqual(default, {"service": "http_status:404"})
        self.assertEqual(private["hostname"], public["hostname"])
        self.assertEqual(private["service"], "http://127.0.0.1:8182")
        self.assertEqual(public["service"], "http://127.0.0.1:8181")
        for path in ("/admin", "/admin/", "/api/v1/admin/overview", "/api/v1/admin/users/1/status"):
            self.assertRegex(path, private["path"])
        for path in ("/", "/dashboard", "/api/v1/auth/csrf", "/api/v1/ai/chat", "/api/v1/activity/sync"):
            self.assertNotRegex(path, private["path"])

    def test_default_deny_and_exact_flows(self):
        deny, *rest = render.policies(self.team)["items"]
        self.assertEqual(deny["spec"], {"podSelector": {}, "policyTypes": ["Ingress", "Egress"]})
        inbound, outbound, external = set(), set(), set()
        for obj in rest:
            spec = obj["spec"]
            name = obj["metadata"]["name"]
            self.assertEqual(obj["metadata"]["namespace"], "mindfulstep")
            self.assertEqual(spec["endpointSelector"]["matchLabels"], {render.LABEL: name})
            expected_dns, permitted_dns = set(), set()
            for direction in ("egress", "ingress"):
                for rule in spec[direction]:
                    target, = rule["toPorts"]
                    port = int(target["ports"][0]["port"])
                    if port == 53:
                        self.assertEqual(rule["toEndpoints"][0]["matchLabels"]["k8s:k8s-app"], "kube-dns")
                        permitted_dns.update(d["matchName"] for d in target["rules"]["dns"])
                    elif "toFQDNs" in rule:
                        for d in rule["toFQDNs"]:
                            host = d["matchName"]
                            expected_dns.add(host)
                            external.add((name, host, port))
                            if port == 443:
                                self.assertEqual(target["serverNames"], [host])
                    elif direction == "egress":
                        dest = rule["toEndpoints"][0]["matchLabels"][render.LABEL]
                        outbound.add((name, dest, port))
                        expected_dns.add(dest + ".mindfulstep.svc.cluster.local")
                    else:
                        inbound.add((rule["fromEndpoints"][0]["matchLabels"][render.LABEL], name, port))
            if name == "edge":
                expected_dns.add("_v2-origintunneld._tcp.argotunnel.com")
            self.assertEqual(expected_dns, permitted_dns)
        self.assertEqual(inbound, outbound)
        self.assertEqual(inbound, {("edge", "spring", 8080), ("spring", "mysql", 3306),
                                   ("spring", "fastapi", 8000)})
        self.assertEqual(external, {("edge", "region1.v2.argotunnel.com", 7844),
                                    ("edge", "region2.v2.argotunnel.com", 7844),
                                    ("edge", "example.cloudflareaccess.com", 443),
                                    ("spring", "youtube.googleapis.com", 443),
                                    ("spring", "smtp.gmail.com", 587),
                                    ("fastapi", "generativelanguage.googleapis.com", 443)})

    def test_renderer_and_proxy(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "policy"
            base = [sys.executable, str(render.ROOT / "render.py"), "--out", str(path),
                    "--idp", self.ids[0], "--group", self.ids[1], "--host"]
            for bad in (["https://app.example.test"], [self.host, "--team", self.team]):
                self.assertNotEqual(subprocess.run(base + bad, capture_output=True).returncode, 0)
            args = base + [self.host, "--team", self.team, "--tunnel", self.ids[2], "--audience", "a" * 64]
            subprocess.run(args + ["--managed-log"], check=True)
            def read(file):
                return json.loads((path / file).read_text(encoding="utf-8"))
            self.assertTrue(read("dns.json")["proxied"])
            self.assertEqual(read("managed-log.json")["action_parameters"]["overrides"]["action"], "log")
            self.assertEqual(read("owasp-log.json")["action_parameters"]["overrides"]["rules"][0]["action"], "log")
            self.assertEqual(read("network.json"), render.policies(self.team))
            spring, ai, *services = read("internal.json")["items"]
            self.assertEqual(spring["data"]["SPRING_PROFILES_ACTIVE"], "prod,perimeter")
            self.assertEqual(ai["data"]["APP_ENV"], "production")
            self.assertEqual({s["spec"]["type"] for s in services}, {"ClusterIP"})
            nginx = (path / "mindfulstep.conf").read_text(encoding="utf-8")
            self.assertEqual(re.findall(r"listen (\S+)", nginx), ["127.0.0.1:8181", "127.0.0.1:8182"])
            for directive in ("limit_req_dry_run on;", "limit_conn_dry_run on;",
                              "proxy_set_header X-MindfulStep-Admin-Gateway $gateway_proof;",
                              "proxy_set_header X-Forwarded-For $remote_addr;",
                              "if ($deny_admin) { return 403; }"):
                self.assertIn(directive, nginx)
            self.assertNotIn("__HOST__", nginx)
            self.assertNotIn("$request_uri", nginx)
            path = Path(tmp) / "free"
            base[3] = str(path)
            subprocess.run(base + [self.host, "--free-ruleset", "0" * 24 + "dfb893ba"], check=True)
            self.assertFalse(read("free-review.json")["enabled"])
            self.assertFalse((path / "owasp-log.json").exists())


if __name__ == "__main__":
    unittest.main()
