import assert from "node:assert/strict";
import fs from "node:fs";
import test, { after, before } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const migrations = new URL("../supabase/migrations/", import.meta.url);
const db = new PGlite();

// Sustituto mínimo de las piezas de Supabase que usan las migraciones.
const supabaseStub = `
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage;
create table auth.users(id uuid primary key default gen_random_uuid(), raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public, storage to anon, authenticated, service_role;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;`;

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const newUser = async () => (await one("insert into auth.users default values returning id")).id;
const roleOf = async (id) => (await one("select platform_role from public.profiles where id = $1", [id])).platform_role;

async function as(userId, sql, params = []) {
  await db.exec("begin");
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await db.exec("set local role authenticated");
    const result = await db.query(sql, params);
    await db.exec("commit");
    return result.rows;
  } catch (error) {
    await db.exec("rollback");
    throw error;
  }
}

let admin;
before(async () => {
  await db.exec(supabaseStub);
  for (const file of fs.readdirSync(migrations).sort()) {
    const sql = fs.readFileSync(new URL(file, migrations), "utf8").replace(/create extension if not exists pgcrypto;/i, "");
    await db.exec(sql);
  }
  admin = await newUser();
  await db.query("update public.profiles set platform_role = 'admin' where id = $1", [admin]);
});
after(() => db.close());

test("ninguna cuenta puede reclamar el rol de administrador", async () => {
  await assert.rejects(as(await newUser(), "select public.claim_initial_admin()"), /does not exist/);
});

test("solo un administrador cambia roles", async () => {
  const member = await newUser();
  await assert.rejects(as(member, "select public.set_platform_role($1, 'admin')", [member]), /Administrator access required/);
  await assert.rejects(as(member, "update public.profiles set platform_role = 'admin' where id = $1", [member]), /permission denied/);
  assert.equal(await roleOf(member), "member");

  await as(admin, "select public.set_platform_role($1, 'instructor')", [member]);
  assert.equal(await roleOf(member), "instructor");
  await assert.rejects(as(admin, "select public.set_platform_role($1, 'dueño')", [member]), /Invalid role/);
  await assert.rejects(as(admin, "select public.set_platform_role($1, 'member')", [admin]), /cannot remove their own role/);
});

test("el certificado exige nota y asistencia mínimas", async () => {
  const course = (await one("select id from public.courses limit 1")).id;
  const cohort = (await one("insert into public.cohorts(course_id, name, starts_at, ends_at, capacity, status) values ($1, 'Grupo', now() - interval '30 days', now(), 20, 'completed') returning id", [course])).id;
  const sessions = [];
  for (const status of ["completed", "completed", "completed", "completed", "completed", "cancelled"]) {
    sessions.push((await one("insert into public.live_sessions(course_id, cohort_id, title, starts_at, ends_at, meet_url, status) values ($1, $2, 'Clase', now() - interval '2 days', now() - interval '1 day', 'https://meet.google.com/abc', $3) returning id", [course, cohort, status])).id);
  }
  const activity = async (status) => (await one("insert into public.activities(course_id, cohort_id, title, points, status, created_by) values ($1, $2, 'Tarea', 20, $3, $4) returning id", [course, cohort, status, admin])).id;
  const graded = await activity("finalized");
  await activity("draft");

  async function student({ attendance, score, status = "reviewed" }) {
    const id = await newUser();
    await db.query("insert into public.cohort_memberships(cohort_id, course_id, user_id) values ($1, $2, $3)", [cohort, course, id]);
    for (const [index, value] of attendance.entries()) await db.query("insert into public.attendance_records(session_id, user_id, status, marked_by) values ($1, $2, $3, $4)", [sessions[index], id, value, admin]);
    if (score !== undefined) await db.query("insert into public.activity_submissions(activity_id, user_id, status, score) values ($1, $2, $3, $4)", [graded, id, status, score]);
    return id;
  }
  const p = "present", x = "absent";
  const cases = {
    "cumple justo en el mínimo (80% y 70%)": [await student({ attendance: [p, "late", p, p, x], score: 14 }), 80, 70, true],
    "nota insuficiente": [await student({ attendance: [p, p, p, p, p], score: 13 }), 100, 65, false],
    "asistencia insuficiente": [await student({ attendance: [p, p, p, x, x], score: 20 }), 60, 100, false],
    "la falta justificada no cuenta": [await student({ attendance: [p, p, p, p, "excused"], score: 20 }), 100, 100, true],
    "sin registros": [await student({ attendance: [] }), 0, 0, false],
    "entrega sin revisar": [await student({ attendance: [p, p, p, p, p], score: 20, status: "submitted" }), 100, 0, false],
  };
  const query = async () => new Map((await as(admin, "select * from public.certificate_eligibility($1)", [cohort])).map((row) => [row.user_id, row]));
  const rows = await query();
  for (const [name, [id, attendance, score, eligible]] of Object.entries(cases)) {
    const row = rows.get(id);
    assert.deepEqual([Number(row.attendance_percent), Number(row.score_percent), row.eligible], [attendance, score, eligible], name);
  }

  await db.query("insert into public.certificate_templates(course_id, minimum_score, minimum_attendance) values ($1, 60, 50)", [course]);
  const relaxed = await query();
  assert.equal(relaxed.get(cases["nota insuficiente"][0]).eligible, true, "usa los mínimos de la plantilla del curso");
});
