"""Contas de avaliação do site: coordenação, professor e aluno. Rode na VPS como root.

  python3 test-access.py criar      cria ou renova as três contas e mostra as senhas só neste terminal
  python3 test-access.py conferir   mostra a situação das contas, da turma e do curso
  python3 test-access.py encerrar   bloqueia as contas, troca as senhas e fecha a turma para novos; nada é apagado
"""
import json
import re
import secrets
import subprocess
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path("/opt/ecotuca")
GATEWAY = "http://127.0.0.1:8100"
USERS = "/auth/v1/admin/users"
MARK = "ecotuca_test_access"
# A turma abre depois da coordenação e recebe o professor antes do aluno.
ACCOUNTS = (
    ("admin", "avaliacao.coordenacao@ecotuca.com.br", "Coordenação (avaliação)", "ADMINISTRAÇÃO"),
    ("teacher", "avaliacao.professor@ecotuca.com.br", "Professor (avaliação)", "PROFESSOR"),
    ("student", "avaliacao.aluno@ecotuca.com.br", "Aluno (avaliação)", "ALUNO"),
)
COHORT = "Turma de avaliação"
TRACK_TITLE = "Formação de Agentes de Turismo de Base Comunitária"
# Mesmo identificador que import_course calcula para o curso "formacao-tbc".
TRACK = "md5('ecotuca:formacao-tbc:track')::uuid"
LETTERS = "abcdefghjkmnpqrstuvwxyz23456789"


def read_env(path):
    result = {}
    for line in path.read_text().splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            name, value = line.split("=", 1)
            result[name] = value.strip("'")
    return result


def sql(command):
    done = subprocess.run(
        ["docker", "exec", "-i", "supabase-db", "psql", "-X", "-Atq", "-F", "|", "-U", "supabase_admin",
         "-d", "postgres", "-v", "ON_ERROR_STOP=1"],
        input=command, text=True, capture_output=True,
    )
    if done.returncode:
        raise SystemExit("PAROU no banco: " + (done.stderr.strip().splitlines() or ["erro desconhecido"])[0])
    return done.stdout.strip()


def auth(key, path, method, values):
    request = urllib.request.Request(
        GATEWAY + path, data=json.dumps(values).encode(), method=method,
        headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as error:
        raise SystemExit(f"PAROU no serviço de contas: HTTP {error.code}") from None


def find(email):
    """Id da conta criada por este script. Para se o endereço pertence a outra conta."""
    row = sql(f"select id, coalesce(raw_app_meta_data->>'{MARK}', 'false') from auth.users where email = '{email}';")
    if not row:
        return None
    user_id, marked = row.split("|")
    if marked != "true":
        raise SystemExit(f"PAROU: {email} já existe e não foi criada por este script. Nada foi alterado nela.")
    return str(uuid.UUID(user_id))


def new_password():
    return "-".join("".join(secrets.choice(LETTERS) for _ in range(5)) for _ in range(4))


def create(key):
    existing = {email: find(email) for _, email, _, _ in ACCOUNTS}
    shown = []
    for role, email, name, label in ACCOUNTS:
        password = new_password()
        values = {"password": password, "email_confirm": True, "app_metadata": {MARK: "true"}}
        if existing[email]:
            user_id = existing[email]
            auth(key, f"{USERS}/{user_id}", "PUT", values)
        else:
            user_id = str(uuid.UUID(auth(key, USERS, "POST", {"email": email, **values})["id"]))
        sql(f"""insert into public.profiles (id, full_name, email, role, status)
                values ('{user_id}', '{name}', '{email}', '{role}', 'approved')
                on conflict (id) do update set role = excluded.role, status = 'approved';""")
        shown.append((label, email, password))
        if role == "admin":
            admin_id = user_id
            open_cohort(admin_id)
            set_intake(True)
        else:
            sql(f"""select set_config('request.jwt.claim.sub', '{admin_id}', false);
              select public.add_cohort_member(id, '{user_id}') from public.cohorts where name = '{COHORT}';""")
    return shown


def open_cohort(admin_id):
    """A turma nasce ligada ao curso. Importar o pacote depois preenche a mesma trilha."""
    sql(f"""begin;
      insert into public.learning_tracks (id, title, status, created_by)
        values ({TRACK}, '{TRACK_TITLE}', 'draft', '{admin_id}') on conflict (id) do nothing;
      insert into public.cohorts (name, track_id, starts_on, status, created_by)
        select '{COHORT}', {TRACK}, current_date, 'active', '{admin_id}'
        where not exists (select 1 from public.cohorts where name = '{COHORT}');
      commit;""")


def set_intake(is_open):
    """A turma só recebe pessoas novas sozinha durante a avaliação. O campo existe a partir de 20270102."""
    if sql("select count(*) from information_schema.columns where table_schema = 'public' "
           "and table_name = 'cohorts' and column_name = 'intake_open';") == "1":
        sql(f"update public.cohorts set intake_open = {str(is_open).lower()} where name = '{COHORT}';")


def status():
    for _, email, _, label in ACCOUNTS:
        state = sql(f"select status from public.profiles where email = '{email}';") or "não criada"
        print(f"  {label}: {state}")
    print("  turma: " + (sql(f"""select c.status || ', ' ||
      (select count(*) from public.cohort_teachers t where t.cohort_id = c.id) || ' professor(es), ' ||
      (select count(*) from public.cohort_students s where s.cohort_id = c.id and s.status = 'active') || ' aluno(s)'
      from public.cohorts c where c.name = '{COHORT}' limit 1;""") or "não criada"))
    print("  curso: " + (sql(f"""select t.status || ', ' ||
      (select count(*) from public.lessons l join public.learning_modules m on m.id = l.module_id
        where m.track_id = t.id and l.status = 'published') || ' etapas publicadas, ' ||
      (select count(*) from public.lessons l join public.learning_modules m on m.id = l.module_id
        where m.track_id = t.id and l.status = 'draft') || ' em rascunho, ' ||
      (select count(*) from public.activity_answers a join public.lesson_activities x on x.id = a.activity_id
        join public.lessons l on l.id = x.lesson_id join public.learning_modules m on m.id = l.module_id
        where m.track_id = t.id) || ' respostas de alunos'
      from public.learning_tracks t where t.id = {TRACK};""") or "não importado"))


def close(key):
    set_intake(False)
    for _, email, _, label in ACCOUNTS:
        user_id = find(email)
        if user_id:
            sql(f"update public.profiles set status = 'suspended' where id = '{user_id}';")
            auth(key, f"{USERS}/{user_id}", "PUT", {"password": secrets.token_urlsafe(36)})
            print(f"  {label}: bloqueada")


def main():
    mode = sys.argv[1] if len(sys.argv) == 2 else ""
    if mode not in ("criar", "conferir", "encerrar"):
        raise SystemExit("uso: test-access.py criar|conferir|encerrar")
    host = read_env(ROOT / "host.env")["ECOTUCA_HOST"]
    if not re.fullmatch(r"[a-z0-9.-]+", host):
        raise SystemExit("PAROU: endereço do site inválido.")
    key = read_env(ROOT / "supabase" / ".env")["SERVICE_ROLE_KEY"]
    if mode == "encerrar":
        close(key)
        print("CONTAS DE AVALIAÇÃO ENCERRADAS. Para reabrir, rode criar.")
        return
    shown = create(key) if mode == "criar" else []
    print("SITUAÇÃO")
    status()
    if shown:
        print(f"\nACESSOS (entrar em https://{host}/login)")
        for label, email, password in shown:
            print(f"\n  {label}\n  e-mail: {email}\n  senha:  {password}")
        print("\nGuarde as senhas agora: elas não ficam salvas. Rodar criar de novo gera outras.")


if __name__ == "__main__":
    main()
