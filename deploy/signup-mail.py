"""Deliver the private application queue from the VPS."""
import html
import json
import re
import secrets
import smtplib
import ssl
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import formataddr, formatdate
from pathlib import Path

ROOT = Path("/opt/ecotuca")
REST = "/rest/v1"
AUTH = "/auth/v1/admin"
GATEWAY = "http://127.0.0.1:8100"


class AccountConflict(Exception):
    pass


def read_env(path):
    result = {}
    for line in path.read_text().splitlines():
        if "=" not in line or line.lstrip().startswith("#"):
            continue
        name, value = line.split("=", 1)
        result[name] = value[1:-1] if value.startswith("'") and value.endswith("'") else value
    return result


def api(key, path, method="GET", values=None, prefer=None):
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    if prefer:
        headers["Prefer"] = prefer
    payload = json.dumps(values).encode() if values is not None else None
    with urllib.request.urlopen(urllib.request.Request(
        GATEWAY + path, data=payload, method=method, headers=headers,
    ), timeout=12) as response:
        data = response.read()
    return json.loads(data) if data else None


def activation_hash(job, key):
    existing = api(key, f"{REST}/rpc/find_signup_auth_user", "POST", {"p_id": job["id"]})
    if existing and not existing[0]["belongs_to_application"]:
        raise AccountConflict()

    if existing:
        user_id = existing[0]["id"]
    else:
        user = api(key, f"{AUTH}/users", "POST", {
            "email": job["email"], "password": secrets.token_urlsafe(36), "email_confirm": True,
            "app_metadata": {"ecotuca_application_id": job["id"]},
        })
        user_id = user["id"]

    profiles = api(key, f'{REST}/profiles?id=eq.{user_id}&select=role,status')
    if profiles:
        if profiles[0]["role"] != job["role"] or profiles[0]["status"] != "approved":
            raise AccountConflict()
    else:
        api(key, f"{REST}/profiles?on_conflict=id", "POST", {
            "id": user_id, "full_name": job["name"], "email": job["email"],
            "role": job["role"], "status": "approved",
        }, "resolution=ignore-duplicates,return=minimal")

    link = api(key, f"{AUTH}/generate_link", "POST", {"type": "recovery", "email": job["email"]})
    value = link.get("hashed_token") or link.get("properties", {}).get("hashed_token")
    if not value or not re.fullmatch(r"[a-fA-F0-9]{32,128}", value):
        raise ValueError("Unexpected token format")
    return value


def send(job, template, auth_env, runtime, key):
    address = auth_env["SMTP_ADMIN_EMAIL"]
    coordination = job["kind"] == "coordination"
    destination = runtime["ECOTUCA_ADMIN_MAIL_TO"] if coordination else job["email"]
    role = {"student": "Aluno", "teacher": "Professor", "guide": "Guia", "tourist": "Visitante"}[job["role"]]
    replacements = {
        "ECOTUCA_APPLICATION_PROTOCOL": job["id"],
        "ECOTUCA_APPLICANT_NAME": " ".join((job["name"] or "").split()),
        "ECOTUCA_APPLICANT_ROLE": role,
        "ECOTUCA_ACTIVATION_HASH": activation_hash(job, key) if job["kind"] == "welcome" else "",
    }

    def body(kind):
        return re.sub("|".join(replacements), lambda match:
                      html.escape(replacements[match[0]]) if kind == "html" else replacements[match[0]],
                      template[kind])

    message = EmailMessage()
    message["From"] = formataddr(("ECOTUCA", address))
    message["To"] = destination
    message["Date"] = formatdate(localtime=False)
    message["Subject"] = template["subject"]
    message["Message-ID"] = f'<{job["id"]}.{job["kind"]}@ecotuca.com.br>'
    message.set_content(body("text"))
    message.add_alternative(body("html"), subtype="html")
    with smtplib.SMTP_SSL(auth_env["SMTP_HOST"], int(auth_env["SMTP_PORT"]),
                          context=ssl.create_default_context(), timeout=15) as smtp:
        smtp.login(auth_env["SMTP_USER"], auth_env["SMTP_PASS"])
        smtp.send_message(message)


def main():
    env = read_env(ROOT / "supabase" / ".env")
    runtime = read_env(ROOT / "app-runtime.env")
    key = env["SERVICE_ROLE_KEY"]
    templates = json.loads((ROOT / "mail" / "templates.json").read_text(encoding="utf-8"))
    jobs = api(key, f"{REST}/rpc/claim_signup_mail", "POST", {})
    for job in jobs:
        try:
            send(job, templates[job["kind"]], env, runtime, key)
            result = {"delivered_at": datetime.now(timezone.utc).isoformat(), "failure": None}
        except AccountConflict:
            result = {"failure": "account_conflict"}
        except (OSError, ValueError, smtplib.SMTPException, KeyError) as exc:
            print(f'{job["kind"]}: tentativa {job["attempts"]}, falha {type(exc).__name__}', flush=True)
            result = {"failure": "temporary"}
        query = urllib.parse.urlencode({"application_id": f'eq.{job["id"]}', "kind": f'eq.{job["kind"]}',
                                        "attempts": f'eq.{job["attempts"]}'})
        api(key, f"{REST}/signup_mail_queue?{query}", "PATCH", result, "return=minimal")
        if result["failure"] is None or result["failure"] == "account_conflict":
            print(f'{job["kind"]}: {"entregue ao SMTP" if result["failure"] is None else "conta existente exige revisão"}', flush=True)


if __name__ == "__main__":
    main()
