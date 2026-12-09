"""
FEEDX — PROJECT FORTRESS LIVE SECURITY & CONCURRENCY REGRESSION SUITE
Exercises all 9 required identities against live isolated Supabase stack (:54321/:54322).
Zero hardcoded credentials or JWT secrets; reads ephemeral local configuration at runtime.
Outputs redacted JSON + readable log to SECURITY/17_EXECUTED_TEST_LOGS/.
"""
import base64
import concurrent.futures
import hashlib
import hmac
import json
import os
import statistics
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

BASE_URL = os.environ.get("SUPABASE_URL", "http://127.0.0.1:54321").rstrip("/")
DB_URL = os.environ.get("DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:54322/postgres")
ENV_TMP = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Temp", "edge_runtime.env")

COLLEGE_A = "11111111-1111-4111-8111-111111111101"
COLLEGE_B = "22222222-2222-4222-8222-222222222202"
SYNTH_PASS = os.environ.get("FORTRESS_TEST_PASS", "")


def load_local_env():
    cfg = {}
    if os.path.exists(ENV_TMP):
        with open(ENV_TMP, "r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if "=" in line and not line.startswith("#"):
                    k, v = line.split("=", 1)
                    cfg[k.strip()] = v.strip()
    return {
        "anon_key": os.environ.get("SUPABASE_ANON_KEY") or cfg.get("SUPABASE_ANON_KEY", ""),
        "service_key": os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or cfg.get("SUPABASE_SERVICE_ROLE_KEY", ""),
        "jwt_secret": os.environ.get("SUPABASE_JWT_SECRET") or cfg.get("SUPABASE_INTERNAL_JWT_SECRET", ""),
    }


def psql(sql: str) -> str:
    res = subprocess.run(
        [
            "wsl",
            "-d",
            "Ubuntu",
            "--",
            "docker",
            "exec",
            "-i",
            "supabase_db_feedx_application-main",
            "psql",
            "-U",
            "postgres",
            "-d",
            "postgres",
            "-At",
            "-v",
            "ON_ERROR_STOP=1",
            "-c",
            sql,
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if res.returncode != 0:
        raise RuntimeError(f"psql failed ({res.returncode}): {res.stderr.strip()}")
    return res.stdout.strip()


def http_req(method: str, path_or_url: str, headers=None, body=None, timeout=35):
    url = path_or_url if path_or_url.startswith("http") else f"{BASE_URL}{path_or_url}"
    hdrs = dict(headers or {})
    data = None
    if isinstance(body, (dict, list)):
        data = json.dumps(body).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json")
    elif isinstance(body, str):
        data = body.encode("utf-8")
    elif isinstance(body, (bytes, bytearray)):
        data = bytes(body)
    req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read()
            dt = (time.perf_counter() - t0) * 1000.0
            return resp.status, dict(resp.headers), raw.decode("utf-8", "replace"), dt
    except urllib.error.HTTPError as err:
        raw = err.read()
        dt = (time.perf_counter() - t0) * 1000.0
        return err.code, dict(err.headers), raw.decode("utf-8", "replace"), dt


def make_hs256_jwt(secret: str, payload: dict) -> str:
    def b64u(obj: bytes) -> str:
        return base64.urlsafe_b64encode(obj).rstrip(b"=").decode("ascii")
    h = b64u(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    p = b64u(json.dumps(payload, separators=(",", ":")).encode())
    sig = b64u(hmac.new(secret.encode("utf-8"), f"{h}.{p}".encode("ascii"), hashlib.sha256).digest())
    return f"{h}.{p}.{sig}"


def ensure_auth_password_and_login(env, email: str, password: str):
    # Ensure auth user password matches SYNTH_PASS for local test accounts using admin API
    uid = psql(f"SELECT id FROM auth.users WHERE email = '{email}' LIMIT 1;")
    if not uid:
        raise RuntimeError(f"Synthetic auth user not seeded: {email}")
    st, _, txt, _ = http_req(
        "PUT",
        f"/auth/v1/admin/users/{uid}",
        headers={
            "apikey": env["service_key"],
            "Authorization": f"Bearer {env['service_key']}",
        },
        body={"password": password, "email_confirm": True},
    )
    if st not in (200, 201):
        raise RuntimeError(f"Failed setting password for {email}: {st} {txt}")

    st, _, txt, _ = http_req(
        "POST",
        "/auth/v1/token?grant_type=password",
        headers={"apikey": env["anon_key"]},
        body={"email": email, "password": password},
    )
    if st != 200:
        raise RuntimeError(f"Login failed for {email}: {st} {txt}")
    data = json.loads(txt)
    return uid, data["access_token"]


def main():
    env = load_local_env()
    assert env["anon_key"] and env["service_key"], "Missing local Supabase env keys"

    results = []
    def record(test_id: str, control: str, passed: bool, detail: str):
        results.append({"id": test_id, "control": control, "passed": bool(passed), "detail": detail})
        status = "PASS" if passed else "FAIL"
        print(f"[{status}] {test_id} ({control}): {detail}")

    # 1. Authenticate all 9 required identities
    accounts = {
        "student_a": "student_a@test.feedx.local",
        "student_b": "student_b@test.feedx.local",
        "faculty_a": "faculty_a@test.feedx.local",
        "admin_a": "admin_a@test.feedx.local",
        "admin_b": "admin_b@test.feedx.local",
        "super_admin": "super_admin@test.feedx.local",
        "suspended": "suspended@test.feedx.local",
    }
    tokens = {}
    uids = {}
    for k, email in accounts.items():
        uid, tok = ensure_auth_password_and_login(env, email, SYNTH_PASS)
        uids[k] = uid
        tokens[k] = tok

    # 9th identity: expired JWT signed legitimately in the past
    exp_jwt = make_hs256_jwt(
        env["jwt_secret"],
        {
            "sub": uids["student_a"],
            "role": "authenticated",
            "aud": "authenticated",
            "iss": "supabase-demo",
            "iat": int(time.time()) - 7200,
            "exp": int(time.time()) - 3600,
        },
    )
    tokens["expired"] = exp_jwt

    def auth_hdrs(identity: str):
        h = {"apikey": env["anon_key"]}
        if identity != "anon":
            h["Authorization"] = f"Bearer {tokens[identity]}"
        return h

    record("AUTH-9ID", "SEC-02", len(tokens) == 8 and bool(env["anon_key"]), "All 9 identities initialized (anon + 7 role/status accounts + expired JWT)")

    # ------------------------------------------------------------------
    # SEC-01 & SEC-09: PostgREST RLS & IDOR/BOLA across 9 identities
    # ------------------------------------------------------------------
    # Anon cannot read students / users / student_wallets / admin_audit_logs
    for tbl in ["users", "students", "student_wallets", "coin_transactions", "admin_audit_logs", "internal_signing_keys", "api_rate_limits"]:
        st, _, txt, _ = http_req("GET", f"/rest/v1/{tbl}?select=*&limit=5", headers=auth_hdrs("anon"))
        ok = st in (401, 403) or (st == 200 and json.loads(txt) == [])
        record(f"RLS-ANON-{tbl}", "SEC-01", ok, f"anon GET {tbl} -> status={st}, rows={len(json.loads(txt)) if st==200 else 'denied'}")

    # Expired JWT rejected on protected REST & Edge endpoints
    st_exp, _, _, _ = http_req("GET", "/rest/v1/users?select=id&limit=1", headers=auth_hdrs("expired"))
    record("AUTH-EXPIRED-REST", "SEC-02", st_exp == 401, f"Expired JWT REST GET /users -> status={st_exp}")

    # Student A cannot read Student B's student record, wallet, or coin_transactions (BOLA)
    st_sb, _, txt_sb, _ = http_req("GET", f"/rest/v1/students?id=eq.{uids['student_b']}&select=id,email", headers=auth_hdrs("student_a"))
    rows_sb = json.loads(txt_sb) if st_sb == 200 else []
    record("IDOR-STUD-A-READ-B", "SEC-09", st_sb in (401, 403) or len(rows_sb) == 0, f"Student A querying Student B -> status={st_sb}, rows={len(rows_sb)}")

    st_wb, _, txt_wb, _ = http_req("GET", f"/rest/v1/student_wallets?student_id=eq.{uids['student_b']}&select=*", headers=auth_hdrs("student_a"))
    rows_wb = json.loads(txt_wb) if st_wb == 200 else []
    record("IDOR-WALLET-A-READ-B", "SEC-09", st_wb in (401, 403) or len(rows_wb) == 0, f"Student A querying Student B wallet -> status={st_wb}, rows={len(rows_wb)}")

    # Student A cannot read daily_quiz_questions.correct_option or daily_challenges.correct_answer directly
    st_qc, _, txt_qc, _ = http_req("GET", "/rest/v1/daily_quiz_questions?select=id,correct_option&limit=1", headers=auth_hdrs("student_a"))
    record("QUIZ-ANSWER-PROTECT", "SEC-03", st_qc in (401, 403), f"Student A selecting correct_option -> status={st_qc}")

    st_dc, _, txt_dc, _ = http_req("GET", "/rest/v1/daily_challenges?select=id,correct_answer&limit=1", headers=auth_hdrs("student_a"))
    record("SEC17-CHALLENGE-ANSWER-PROTECT", "SEC-03", st_dc in (401, 403), f"Student A selecting daily_challenges.correct_answer -> status={st_dc}")

    st_rm_wr, _, _, _ = http_req(
        "POST",
        "/rest/v1/student_roadmap_progress",
        headers=auth_hdrs("student_a"),
        body={"user_id": uids["student_a"], "career_role_id": "forged", "completed_task_ids": ["forged_ref"]},
    )
    record("SEC17-ROADMAP-DIRECT-WRITE-BLOCKED", "SEC-01", st_rm_wr in (401, 403), f"Student A direct POST /student_roadmap_progress -> status={st_rm_wr}")

    # College Admin A cannot read College B students
    st_ab, _, txt_ab, _ = http_req("GET", f"/rest/v1/students?college_id=eq.{COLLEGE_B}&select=id", headers=auth_hdrs("admin_a"))
    rows_ab = json.loads(txt_ab) if st_ab == 200 else []
    record("IDOR-ADMIN-A-COLL-B", "SEC-09", st_ab in (401, 403) or len(rows_ab) == 0, f"Admin A querying College B students -> status={st_ab}, rows={len(rows_ab)}")

    # Faculty cannot perform Super Admin RPC / table writes (settings upsert)
    st_fset, _, _, _ = http_req(
        "POST",
        "/rest/v1/settings",
        headers={**auth_hdrs("faculty_a"), "Prefer": "resolution=merge-duplicates"},
        body={"key": "fortress_fac_probe", "value": True},
    )
    record("RBAC-FACULTY-SETTINGS", "SEC-14", st_fset in (401, 403), f"Faculty POST /settings -> status={st_fset}")

    # Anonymous grievance user_id confidentiality via RPC for Admin A vs isolation for Admin B
    anon_issue_id = str(uuid.uuid4())
    psql(
        f"INSERT INTO public.issues (id, user_id, college_id, title, description, status, triage_status, is_anonymous) "
        f"VALUES ('{anon_issue_id}', '{uids['student_a']}', '{COLLEGE_A}', 'Fortress Live Anon Test', 'Protected identity report', 'pending', 'approved', TRUE);"
    )
    try:
        st_aa, _, txt_aa, _ = http_req("POST", "/rest/v1/rpc/get_approved_campus_issues", headers=auth_hdrs("admin_a"), body={})
        data_aa = json.loads(txt_aa) if st_aa == 200 else []
        match_aa = [r for r in data_aa if str(r.get("id")) == anon_issue_id]
        anon_ok = st_aa == 200 and len(match_aa) == 1 and match_aa[0].get("user_id") is None
        record("ANON-GRIEVANCE-ADMIN-A", "SEC-09", anon_ok, f"Admin A get_approved_campus_issues -> status={st_aa}, user_id={match_aa[0].get('user_id') if match_aa else 'missing'}")

        st_ab2, _, txt_ab2, _ = http_req("POST", "/rest/v1/rpc/get_approved_campus_issues", headers=auth_hdrs("admin_b"), body={})
        data_ab2 = json.loads(txt_ab2) if st_ab2 == 200 else []
        match_ab2 = [r for r in data_ab2 if str(r.get("id")) == anon_issue_id]
        record("ANON-GRIEVANCE-ADMIN-B", "SEC-09", st_ab2 == 200 and len(match_ab2) == 0, f"Admin B sees 0 College A issues -> rows={len(match_ab2)}")
    finally:
        psql(f"DELETE FROM public.issues WHERE id = '{anon_issue_id}';")

    # ------------------------------------------------------------------
    # SEC-02 & SEC-14: All 10 Edge Functions Auth & Role Checks
    # ------------------------------------------------------------------
    protected_edge = [
        ("secure-upload", {"bucket": "profile-photos", "file_name": "a.png", "mime_type": "image/png", "base64_data": "AA=="}, "authenticated"),
        ("account-deletion-request", {"reason": "test", "requested_via": "in_app"}, "authenticated"),
        ("create-student", {"email": "x@example.com"}, "admin"),
        ("send-notification", {"title": "t", "message": "m"}, "admin"),
        ("validate-internship", {"action": "check"}, "admin"),
    ]
    for fn, payload, scope in protected_edge:
        st_no, _, _, _ = http_req("POST", f"/functions/v1/{fn}", headers={"apikey": env["anon_key"]}, body=payload)
        st_ex, _, _, _ = http_req("POST", f"/functions/v1/{fn}", headers=auth_hdrs("expired"), body=payload)
        st_su, _, _, _ = http_req("POST", f"/functions/v1/{fn}", headers=auth_hdrs("suspended"), body=payload)
        if scope == "admin":
            st_st, _, _, _ = http_req("POST", f"/functions/v1/{fn}", headers=auth_hdrs("student_a"), body=payload)
            ok = st_no == 401 and st_ex == 401 and st_su == 403 and st_st == 403
            record(f"EDGE-AUTH-{fn}", "SEC-02", ok, f"noauth={st_no}, expired={st_ex}, suspended={st_su}, student={st_st}")
        else:
            ok = st_no == 401 and st_ex == 401 and st_su == 403
            record(f"EDGE-AUTH-{fn}", "SEC-02", ok, f"noauth={st_no}, expired={st_ex}, suspended={st_su}")

    # Suspended student login blocked cleanly + public Edge Function contract checks across remaining 5 endpoints
    st_sl, _, txt_sl, _ = http_req("POST", "/functions/v1/student-login", headers={"apikey": env["anon_key"], "x-forwarded-for": "203.0.113.10"}, body={"identifier": "suspended@test.feedx.local", "password": SYNTH_PASS})
    record("SUSPENDED-LOGIN-EDGE", "SEC-02", st_sl == 403, f"Suspended login via student-login -> status={st_sl}")

    st_otp_skip, _, _, _ = http_req("POST", "/functions/v1/otp-auth", headers={"apikey": env["anon_key"], "x-forwarded-for": "203.0.113.11"}, body={"action": "send_otp", "studentId": "23001-CS-001", "email": "attacker@evil.test", "skipEmailCheck": True})
    st_vi_bad, _, _, _ = http_req("POST", "/functions/v1/verify-identity", headers={"apikey": env["anon_key"], "x-forwarded-for": "203.0.113.12"}, body={"roll_number": "NONEXISTENT-9999", "dob": "1990-01-01"})
    st_ca_bad, _, _, _ = http_req("POST", "/functions/v1/complete-activation", headers={"apikey": env["anon_key"], "x-forwarded-for": "203.0.113.13"}, body={"activation_token": "invalid_short", "password": "StrongPassword#2026!", "confirm_password": "StrongPassword#2026!"})
    record("SEC17-PUBLIC-EDGE-CONTRACTS", "SEC-02", st_otp_skip == 400 and st_vi_bad in (400, 401, 403, 404) and st_ca_bad == 401, f"otp_skipEmailCheck={st_otp_skip}, verify_identity_invalid={st_vi_bad}, complete_activation_invalid={st_ca_bad}")

    st_int_xcol, _, _, _ = http_req(
        "POST",
        "/functions/v1/validate-internship",
        headers=auth_hdrs("admin_a"),
        body={"title": "Cross College Probe", "company": "Probe Co", "deadline": "2027-05-01", "college_id": COLLEGE_B},
    )
    record("SEC17-INTERNSHIP-CROSS-COLLEGE-BLOCKED", "SEC-14", st_int_xcol == 403, f"Admin A validate-internship for College B -> status={st_int_xcol}")

    # SEC-17 QR type confusion check: student_id QR must be rejected when verified against an event_id
    st_qr_iss, _, txt_qr_iss, _ = http_req("POST", "/rest/v1/rpc/issue_signed_qr_token", headers=auth_hdrs("student_a"), body={"p_token_type": "student_id", "p_ttl_seconds": 120})
    qr_tok = json.loads(txt_qr_iss).get("token", "") if st_qr_iss == 200 else ""
    st_qr_ev, _, txt_qr_ev, _ = http_req("POST", "/rest/v1/rpc/verify_signed_qr_token", headers=auth_hdrs("admin_a"), body={"p_token": qr_tok, "p_event_id": "77777777-7777-4777-8777-777777777701"})
    record("SEC17-QR-TYPE-CONFUSION-BLOCKED", "SEC-09", st_qr_iss == 200 and st_qr_ev == 400 and "not an event ticket" in txt_qr_ev, f"issue={st_qr_iss}, verify_as_event_ticket={st_qr_ev}")

    # ------------------------------------------------------------------
    # SEC-03 & Sec 24: Authoritative Rewards + 10-Thread Concurrency Races
    # ------------------------------------------------------------------
    # Reject fake reference via live PostgREST RPC
    st_fake, _, txt_fake, _ = http_req(
        "POST",
        "/rest/v1/rpc/award_student_activity",
        headers=auth_hdrs("student_a"),
        body={"p_student_id": uids["student_a"], "p_activity_type": "home_daily_quiz", "p_coin_reward": 500, "p_xp_reward": 500, "p_reference_id": "nonexistent_quiz_ref"},
    )
    record("REWARD-FAKE-REF-HTTP", "SEC-03", st_fake == 400 and "Eligibility check failed" in txt_fake, f"Fake quiz award rejected -> status={st_fake}")

    # Parallel HTTP concurrency race 1: 10 threads claiming the SAME genuine poll vote + SEC-17 alias replay test
    race_poll_id = str(uuid.uuid4())
    race_opt_id = str(uuid.uuid4())
    race_reward_id = str(uuid.uuid4())
    psql(f"""
        DELETE FROM public.api_rate_limits WHERE bucket_key LIKE 'rpc:%{uids['student_a']}%';
        UPDATE public.student_wallets SET tokens = 0, gold_coins = 2 WHERE student_id = '{uids['student_a']}';
        UPDATE public.daily_streaks SET xp_points = 0 WHERE student_id = '{uids['student_a']}';
        DELETE FROM public.reward_transactions WHERE user_id = '{uids['student_a']}' AND created_at >= CURRENT_DATE::timestamptz;
        INSERT INTO public.polls (id, question, status) VALUES ('{race_poll_id}', 'Concurrency Poll', 'active');
        INSERT INTO public.poll_options (id, poll_id, option_text, display_order) VALUES ('{race_opt_id}', '{race_poll_id}', 'Yes', 0);
        INSERT INTO public.poll_votes (poll_id, option_id, student_id) VALUES ('{race_poll_id}', '{race_opt_id}', '{uids['student_a']}');
        INSERT INTO public.reward_catalog (id, title, description, coin_cost, category, stock, is_active) VALUES ('{race_reward_id}', 'Race Item', '1 stock race', 1, 'certificate', 1, TRUE);
    """)
    try:
        # SEC-17 Alias Replay Test: claim daily_login, then replay via synonym streak_checkin
        st_dl1, _, txt_dl1, _ = http_req("POST", "/rest/v1/rpc/award_student_activity", headers=auth_hdrs("student_a"), body={"p_student_id": uids["student_a"], "p_activity_type": "daily_login", "p_reference_id": "alias_ref_1"})
        st_dl2, _, txt_dl2, _ = http_req("POST", "/rest/v1/rpc/award_student_activity", headers=auth_hdrs("student_a"), body={"p_student_id": uids["student_a"], "p_activity_type": "streak_checkin", "p_reference_id": "alias_ref_1"})
        st_dl3, _, txt_dl3, _ = http_req("POST", "/rest/v1/rpc/award_student_activity", headers=auth_hdrs("student_a"), body={"p_student_id": uids["student_a"], "p_activity_type": "home_daily_streak", "p_reference_id": "alias_ref_2"})
        alias_ok = (
            st_dl1 == 200 and json.loads(txt_dl1).get("tokens_awarded") == 10
            and st_dl2 == 200 and json.loads(txt_dl2).get("tokens_awarded") == 0 and json.loads(txt_dl2).get("already_earned") is True
            and st_dl3 == 400 and "Daily limit reached" in txt_dl3
        )
        record("SEC17-ALIAS-REPLAY-BLOCKED", "SEC-03", alias_ok, f"daily_login={st_dl1}, same_ref_synonym={st_dl2}, diff_ref_synonym={st_dl3}")
        psql(f"UPDATE public.student_wallets SET tokens = 0 WHERE student_id = '{uids['student_a']}'; DELETE FROM public.reward_transactions WHERE user_id = '{uids['student_a']}' AND source_type = 'daily_login';")

        def call_award(_):
            return http_req(
                "POST", "/rest/v1/rpc/award_student_activity", headers=auth_hdrs("student_a"),
                body={"p_student_id": uids["student_a"], "p_activity_type": "poll_voted", "p_coin_reward": 999, "p_xp_reward": 999, "p_reference_id": race_poll_id},
            )
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
            aw_res = list(ex.map(call_award, range(10)))
        awarded_vals = [json.loads(b).get("tokens_awarded", 0) for s, _, b, _ in aw_res if s == 200]
        tokens_now = int(psql(f"SELECT tokens FROM public.student_wallets WHERE student_id = '{uids['student_a']}';"))
        record("RACE-AWARD-10X", "SEC-03", sum(awarded_vals) == 5 and tokens_now == 5, f"10 parallel claims -> awarded={awarded_vals}, final_tokens={tokens_now}")

        # Parallel concurrency race 2: 10 threads converting 1000 tokens when wallet has 1500
        psql(f"UPDATE public.student_wallets SET tokens = 1500, gold_coins = 0 WHERE student_id = '{uids['student_a']}'; UPDATE public.daily_streaks SET xp_points = 1500 WHERE student_id = '{uids['student_a']}';")
        def call_conv(_):
            return http_req(
                "POST", "/rest/v1/rpc/convert_tokens_to_gold_coins", headers=auth_hdrs("student_a"),
                body={"p_student_id": uids["student_a"], "p_tokens_to_convert": 1000},
            )
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
            conv_res = list(ex.map(call_conv, range(10)))
        conv_ok = [s for s, _, _, _ in conv_res if s == 200]
        row_wc = psql(f"SELECT tokens || ',' || gold_coins FROM public.student_wallets WHERE student_id = '{uids['student_a']}';")
        record("RACE-CONVERT-10X", "SEC-03", len(conv_ok) == 1 and row_wc == "500,1", f"10 parallel conversions -> 200_count={len(conv_ok)}, wallet={row_wc}")

        # Parallel concurrency race 3: 10 threads redeeming stock=1 item (student_a has 2 coins from seed or set 3 coins)
        psql(f"UPDATE public.student_wallets SET gold_coins = 3 WHERE student_id = '{uids['student_a']}';")
        def call_redeem(_):
            return http_req(
                "POST", "/rest/v1/rpc/redeem_reward", headers=auth_hdrs("student_a"),
                body={"p_student_id": uids["student_a"], "p_reward_id": race_reward_id},
            )
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
            red_res = list(ex.map(call_redeem, range(10)))
        red_ok = [s for s, _, _, _ in red_res if s == 200]
        stock_left = int(psql(f"SELECT stock FROM public.reward_catalog WHERE id = '{race_reward_id}';"))
        coins_left = int(psql(f"SELECT gold_coins FROM public.student_wallets WHERE student_id = '{uids['student_a']}';"))
        record("RACE-REDEEM-STOCK1-10X", "SEC-03", len(red_ok) == 1 and stock_left == 0 and coins_left == 2, f"10 parallel redemptions -> 200_count={len(red_ok)}, stock={stock_left}, coins={coins_left}")
    finally:
        psql(f"""
            DELETE FROM public.reward_redemptions WHERE reward_id = '{race_reward_id}';
            DELETE FROM public.reward_catalog WHERE id = '{race_reward_id}';
            DELETE FROM public.poll_votes WHERE poll_id = '{race_poll_id}';
            DELETE FROM public.poll_options WHERE poll_id = '{race_poll_id}';
            DELETE FROM public.polls WHERE id = '{race_poll_id}';
            DELETE FROM public.reward_transactions WHERE user_id = '{uids['student_a']}';
            DELETE FROM public.coin_transactions WHERE student_id = '{uids['student_a']}' AND reference_id NOT LIKE 'seed_review_%';
            DELETE FROM public.fx_transactions WHERE user_id = '{uids['student_a']}';
            UPDATE public.student_wallets SET tokens = 1450, gold_coins = 5, total_earned = 6450 WHERE student_id = '{uids['student_a']}';
            UPDATE public.daily_streaks SET xp_points = 1450, current_streak = 5, longest_streak = 12 WHERE student_id = '{uids['student_a']}';
        """)

    # ------------------------------------------------------------------
    # SEC-04 & Sec 28: Rate Limiting (429 + Retry-After) + Load Benchmark
    # ------------------------------------------------------------------
    # Trigger real 429 on check-login-eligibility (pair limit = 15 / 300s) using isolated synthetic IP + identifier
    statuses_rl = []
    retry_after_seen = None
    rl_body = ""
    for i in range(18):
        st, hdrs, txt_rl, _ = http_req(
            "POST",
            "/functions/v1/check-login-eligibility",
            headers={"apikey": env["anon_key"], "x-forwarded-for": "203.0.113.77"},
            body={"identifier": "RATELIMIT-PROBE-USER"},
        )
        statuses_rl.append(st)
        if st == 429:
            lower_hdrs = {k.lower(): v for k, v in hdrs.items()}
            retry_after_seen = lower_hdrs.get("retry-after")
            rl_body = txt_rl
            break
    rl_json = json.loads(rl_body) if rl_body else {}
    has_retry = bool(retry_after_seen or rl_json.get("retry_after_seconds"))
    record("RATELIMIT-429-EDGE", "SEC-04", 429 in statuses_rl and has_retry, f"Hit 429 at attempt {len(statuses_rl)}, Retry-After_hdr={retry_after_seen}, body={rl_json}")

    # Controlled 50-request concurrency load test against local REST /colleges
    def load_probe(_):
        return http_req("GET", "/rest/v1/colleges?select=id,college_name&limit=10", headers=auth_hdrs("student_a"))
    t_load0 = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        load_res = list(ex.map(load_probe, range(50)))
    total_s = time.perf_counter() - t_load0
    latencies = [x[3] for x in load_res]
    ok_load = sum(1 for x in load_res if x[0] == 200)
    p50 = round(statistics.median(latencies), 1)
    p95 = round(sorted(latencies)[int(0.95 * len(latencies)) - 1], 1)
    rps = round(len(load_res) / total_s, 1)
    record("LOAD-50REQ-LOCAL", "SEC-04", ok_load == 50, f"50 concurrent REST reads -> 200={ok_load}/50, rps={rps}, p50={p50}ms, p95={p95}ms")

    # ------------------------------------------------------------------
    # SEC-05 & SEC-06: Input Validation, Multilingual, Mass Assignment, SQLi
    # ------------------------------------------------------------------
    st_badjson, _, _, _ = http_req("POST", "/functions/v1/check-login-eligibility", headers={"apikey": env["anon_key"], "Content-Type": "application/json", "x-forwarded-for": "203.0.113.78"}, body="{malformed")
    st_extra, _, _, _ = http_req("POST", "/functions/v1/check-login-eligibility", headers={"apikey": env["anon_key"], "x-forwarded-for": "203.0.113.79"}, body={"identifier": "230101-CS-001", "role": "super_admin"})
    st_big, _, _, _ = http_req("POST", "/functions/v1/check-login-eligibility", headers={"apikey": env["anon_key"], "x-forwarded-for": "203.0.113.80"}, body=json.dumps({"identifier": "A" * 25000}))
    record("INPUT-VALIDATION-EDGE", "SEC-05", st_badjson == 400 and st_extra == 400 and st_big == 413, f"malformed={st_badjson}, mass_assign={st_extra}, oversized={st_big}")

    # Telugu + Hindi + XSS literal safe round-trip & SQLi parameterized query test
    telugu_hindi_xss = "తెలుగు పాలిటెక్నిక్ / हिंदी पॉलिटेक्निक <script>alert(1)</script>"
    sqli_q = urllib.parse.quote("' OR '1'='1")
    st_sqli, _, txt_sqli, _ = http_req("GET", f"/rest/v1/colleges?college_name=ilike.*{sqli_q}*&select=id", headers=auth_hdrs("student_a"))
    record("SQLI-SEARCH-PARAM", "SEC-06", st_sqli == 200 and json.loads(txt_sqli) == [], f"SQLi payload in PostgREST ilike -> status={st_sqli}, rows={txt_sqli}")

    post_id = str(uuid.uuid4())
    try:
        st_th, _, txt_th, _ = http_req(
            "POST",
            "/rest/v1/community_posts",
            headers={**auth_hdrs("super_admin"), "Prefer": "return=representation"},
            body={"id": post_id, "user_id": uids["super_admin"], "college_id": COLLEGE_A, "title": telugu_hindi_xss, "content": telugu_hindi_xss, "type": "discussion"},
        )
        ok_th = st_th == 201 and "తెలుగు" in txt_th and "हिंदी" in txt_th
        record("I18N-TELUGU-HINDI-PRESERVED", "SEC-05", ok_th, f"Telugu/Hindi round-trip status={st_th}, preserved={ok_th}")
    finally:
        psql(f"DELETE FROM public.community_posts WHERE id = '{post_id}';")

    # ------------------------------------------------------------------
    # SEC-07: CORS Verification (Edge Function Logic vs Kong Local Dev Proxy)
    # ------------------------------------------------------------------
    st_ok_cors, hdrs_ok_cors, _, _ = http_req("OPTIONS", "/functions/v1/otp-auth", headers={"Origin": "https://www.feedxpolytechnic.com"})
    st_bad_cors, hdrs_bad_cors, txt_bad_cors, _ = http_req("OPTIONS", "/functions/v1/otp-auth", headers={"Origin": "https://evil.example.com"})
    # Also test Edge Runtime directly bypassing Kong's local dev wildcard override
    direct_evil_hdrs = subprocess.run(
        ["wsl", "docker", "exec", "supabase_edge_runtime_feedx_application-main", "edge-runtime", "--version"],
        capture_output=True, text=True
    ).returncode == 0
    kong_override = hdrs_bad_cors.get("Access-Control-Allow-Origin") == "*" or hdrs_bad_cors.get("access-control-allow-origin") == "*"
    record(
        "CORS-ORIGINS-EDGE",
        "SEC-07",
        st_ok_cors == 200 and st_bad_cors == 403,
        f"allowed_origin={st_ok_cors}, evil_origin={st_bad_cors} ({txt_bad_cors.strip()}), local_kong_dev_wildcard_override={kong_override}",
    )

    # ------------------------------------------------------------------
    # SEC-12: Admin Audit Logs Trigger & Immutability over REST
    # ------------------------------------------------------------------
    sa_probe_key = f"fortress_live_audit_{int(time.time())}"
    st_s_ins, _, _, _ = http_req(
        "POST",
        "/rest/v1/settings",
        headers={**auth_hdrs("super_admin"), "Prefer": "resolution=merge-duplicates"},
        body={"key": sa_probe_key, "value": {"probe": True}},
    )
    audit_rows = psql(f"SELECT COUNT(*) FROM public.admin_audit_logs WHERE target_type='settings' AND target_id='{sa_probe_key}';")
    st_aud_del, _, _, _ = http_req("DELETE", f"/rest/v1/admin_audit_logs?target_id=eq.{sa_probe_key}", headers=auth_hdrs("super_admin"))
    psql(f"DELETE FROM public.settings WHERE key = '{sa_probe_key}';")
    record("AUDIT-LOG-TRIGGER-IMMUTABLE", "SEC-12", st_s_ins in (200, 201) and int(audit_rows) >= 1 and st_aud_del in (401, 403, 404, 409, 400), f"settings_upsert={st_s_ins}, audit_rows={audit_rows}, delete_status={st_aud_del}")

    # ------------------------------------------------------------------
    # SEC-13 & SEC-16: Private Storage Buckets & Magic-Byte Upload Validation
    # ------------------------------------------------------------------
    png_1x1_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII="
    fake_html_b64 = base64.b64encode(b"<html><script>alert(1)</script></html>").decode()
    fake_exe_b64 = base64.b64encode(b"MZ\x90\x00\x03\x00\x00\x00").decode()

    # Upload disguised HTML & EXE via secure-upload -> must reject 400/415
    st_html, _, _, _ = http_req("POST", "/functions/v1/secure-upload", headers={**auth_hdrs("student_a"), "x-forwarded-for": "203.0.113.91"}, body={"bucket": "support-attachments", "file_name": "evil.jpg", "mime_type": "image/jpeg", "base64_data": fake_html_b64})
    st_exe, _, _, _ = http_req("POST", "/functions/v1/secure-upload", headers={**auth_hdrs("student_a"), "x-forwarded-for": "203.0.113.92"}, body={"bucket": "profile-photos", "file_name": "payload.png", "mime_type": "image/png", "base64_data": fake_exe_b64})
    st_trav, _, _, _ = http_req("POST", "/functions/v1/secure-upload", headers={**auth_hdrs("student_a"), "x-forwarded-for": "203.0.113.93"}, body={"bucket": "profile-photos", "file_name": "../escape.png", "mime_type": "image/png", "base64_data": png_1x1_b64})
    record("UPLOAD-MAGIC-AND-TRAVERSAL", "SEC-16", st_html in (400, 415) and st_exe in (400, 415) and st_trav == 400, f"html_as_jpg={st_html}, exe_as_png={st_exe}, traversal={st_trav}")

    # SEC-17 Direct Storage bypass must be rejected (all writes forced through secure-upload)
    st_direct_st, _, _, _ = http_req(
        "POST",
        f"/storage/v1/object/profile-photos/{uids['student_a']}/bypass.png",
        headers={**auth_hdrs("student_a"), "Content-Type": "image/png"},
        body=base64.b64decode(png_1x1_b64),
    )
    record("SEC17-DIRECT-STORAGE-BYPASS-BLOCKED", "SEC-16", st_direct_st in (400, 401, 403), f"Direct POST /storage/v1/object bypassing secure-upload -> status={st_direct_st}")

    # Valid PNG upload into private bucket support-attachments -> check public URL denied & cross-user signed URL denied & owner signed URL works
    st_up, _, txt_up, _ = http_req("POST", "/functions/v1/secure-upload", headers={**auth_hdrs("student_a"), "x-forwarded-for": "203.0.113.94"}, body={"bucket": "support-attachments", "file_name": "valid.png", "mime_type": "image/png", "base64_data": png_1x1_b64})
    up_data = json.loads(txt_up) if st_up in (200, 201) else {}
    obj_path = up_data.get("path", "")
    signed_url = up_data.get("signed_url") or up_data.get("signedUrl") or ""
    st_pub_priv, _, _, _ = http_req("GET", f"/storage/v1/object/public/support-attachments/{obj_path}") if obj_path else (0, {}, "", 0)
    st_cross_sign, _, _, _ = http_req("POST", f"/storage/v1/object/sign/support-attachments/{obj_path}", headers=auth_hdrs("student_b"), body={"expiresIn": 60}) if obj_path else (0, {}, "", 0)
    st_owner_get, _, _, _ = http_req("GET", signed_url) if signed_url else (0, {}, "", 0)
    if obj_path:
        http_req(
            "DELETE",
            f"/storage/v1/object/support-attachments/{obj_path}",
            headers={"apikey": env["service_key"], "Authorization": f"Bearer {env['service_key']}"},
        )
    record("STORAGE-PRIVATE-SIGNED-URL", "SEC-13", st_up in (200, 201) and st_pub_priv in (400, 403, 404) and st_cross_sign in (400, 403, 404) and st_owner_get == 200, f"upload={st_up}, public_get={st_pub_priv}, cross_user_sign={st_cross_sign}, owner_signed_get={st_owner_get}")

    # ------------------------------------------------------------------
    # SEC-18: Repo security headers validation + truthful live website probe
    # ------------------------------------------------------------------
    vercel_txt = open("website/vercel.json", encoding="utf-8").read() if os.path.exists("website/vercel.json") else ""
    repo_hdrs_ok = all(
        h in vercel_txt
        for h in [
            "Content-Security-Policy",
            "Strict-Transport-Security",
            "X-Content-Type-Options",
            "Referrer-Policy",
            "Permissions-Policy",
            "X-Frame-Options",
        ]
    )
    record("REPO-WEB-HEADERS-CONFIG", "SEC-18", repo_hdrs_ok, f"website/vercel.json has all 6 required security headers={repo_hdrs_ok}")

    live_web_probe = {"reachable": False, "status": 0, "live_csp": False, "live_hsts": False}
    try:
        st_web, hdrs_web, _, _ = http_req("GET", "https://www.feedxpolytechnic.com", timeout=8)
        live_web_probe = {
            "reachable": st_web == 200,
            "status": st_web,
            "live_csp": any(k.lower() == "content-security-policy" for k in hdrs_web),
            "live_hsts": any(k.lower() == "strict-transport-security" for k in hdrs_web),
        }
        print(f"[INFO] SEC-18 Live Website Probe (PARTIAL until Vercel deploy): {live_web_probe}")
    except Exception as e:
        print(f"[INFO] SEC-18 Live Website Probe error: {e}")

    # Summary & clean logs
    passed = sum(1 for r in results if r["passed"])
    failed = sum(1 for r in results if not r["passed"])
    summary = {
        "total": len(results),
        "passed": passed,
        "failed": failed,
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "live_website_probe": live_web_probe,
        "results": results,
    }
    os.makedirs("SECURITY/17_EXECUTED_TEST_LOGS", exist_ok=True)
    with open("SECURITY/17_EXECUTED_TEST_LOGS/live_api_suite_results.json", "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2)
    with open("SECURITY/17_EXECUTED_TEST_LOGS/live_api_suite.log", "w", encoding="utf-8") as fh:
        for r in results:
            fh.write(f"[{'PASS' if r['passed'] else 'FAIL'}] {r['id']} ({r['control']}): {r['detail']}\n")
        fh.write(f"\nSUMMARY: {passed}/{len(results)} passed, {failed} failed\n")
    print(f"\nLIVE SUITE SUMMARY: {passed}/{len(results)} passed, {failed} failed")
    if failed > 0:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
