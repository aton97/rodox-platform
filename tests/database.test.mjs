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

async function newCohort(course, { capacity = 20, status = "open" } = {}) {
  return (await one("insert into public.cohorts(course_id, name, starts_at, ends_at, capacity, status) values ($1, 'Grupo', now() - interval '1 day', now() + interval '30 days', $2, $3) returning id", [course, capacity, status])).id;
}
const newCourse = async () => (await one("insert into public.courses(slug, title, summary, level, status, moderation_status) values ('curso-' || gen_random_uuid(), 'Curso', 'Resumen del curso de prueba', 'Básico', 'published', 'approved') returning id")).id;
const enroll = async (user, cohort, by = admin) => (await as(by, "select public.enroll_student($1, $2) as result", [user, cohort]))[0].result;
const membershipOf = (user, course) => one("select * from public.cohort_memberships where user_id = $1 and course_id = $2", [user, course]);
const withdraw = async (membership, by = admin) => (await as(by, "select public.withdraw_student($1) as done", [membership]))[0].done;

test("la matrícula respeta cupos y estado del grupo", async () => {
  const course = await newCourse();
  const cohort = await newCohort(course, { capacity: 1 });
  const [first, second] = [await newUser(), await newUser()];
  await assert.rejects(enroll(first, cohort, first), /Administrator access required/);
  assert.equal(await enroll(first, cohort), "enrolled");
  assert.equal(await enroll(first, cohort), "already_enrolled");
  assert.equal(await enroll(second, cohort), "full");
  assert.equal(await enroll(admin, cohort), "invalid", "solo se matriculan estudiantes");
  for (const status of ["completed", "cancelled"]) assert.equal(await enroll(second, await newCohort(course, { status })), "closed");

  const reserved = await newCohort(course, { capacity: 1 });
  await db.query("insert into public.checkout_reservations(user_id, course_id, cohort_id) values ($1, $2, $3)", [await newUser(), course, reserved]);
  assert.equal(await enroll(second, reserved), "full", "una plaza en proceso de pago cuenta como ocupada");
});

test("el retiro quita el acceso, conserva el historial y permite volver", async () => {
  const course = await newCourse();
  const cohort = await newCohort(course, { capacity: 1 });
  const moduleId = (await one("insert into public.modules(course_id, title, position) values ($1, 'Unidad', 1) returning id", [course])).id;
  await db.query("insert into public.lessons(course_id, module_id, title, position) values ($1, $2, 'Lección', 1)", [course, moduleId]);
  const session = (await one("insert into public.live_sessions(course_id, cohort_id, title, starts_at, ends_at, meet_url) values ($1, $2, 'Clase', now() - interval '2 hours', now() - interval '1 hour', 'https://meet.google.com/abc') returning id", [course, cohort])).id;
  const student = await newUser();
  const lessons = async () => (await as(student, "select id from public.lessons where course_id = $1", [course])).length;

  assert.equal(await enroll(student, cohort), "enrolled");
  assert.equal(await lessons(), 1);
  await db.query("insert into public.attendance_records(session_id, user_id, status, marked_by) values ($1, $2, 'present', $3)", [session, student, admin]);

  const membership = (await membershipOf(student, course)).id;
  await assert.rejects(withdraw(membership, student), /Administrator access required/);
  assert.equal(await withdraw(membership), true);
  assert.equal(await withdraw(membership), false, "no se retira dos veces");
  assert.equal((await membershipOf(student, course)).status, "cancelled");
  assert.equal(await lessons(), 0, "ya no lee las lecciones");
  await assert.rejects(as(student, "insert into public.enrollments(user_id, course_id) values ($1, $2)", [student, course]), /permission denied/);
  assert.equal((await one("select count(*)::int as n from public.attendance_records where user_id = $1", [student])).n, 1);

  assert.equal(await enroll(await newUser(), cohort), "enrolled", "la vacante queda libre");
  assert.equal(await enroll(student, cohort), "full");
  const other = await newCohort(course);
  assert.equal(await enroll(student, other), "enrolled", "puede volver en otro grupo");
  const back = await membershipOf(student, course);
  assert.deepEqual([back.cohort_id, back.status], [other, "active"]);
  assert.equal(await lessons(), 1);
});

async function asVisitor(sql, params = []) {
  await db.exec("begin; set local role anon");
  try { return (await db.query(sql, params)).rows; } finally { await db.exec("rollback"); }
}

test("la web pública muestra solo cursos publicados y grupos en inscripción", async () => {
  const course = await newCourse();
  await as(admin, "update public.courses set title = 'Visible', moderation_status = 'approved', price_cents = 6000, list_price_cents = 10000 where id = $1", [course]);
  const draft = await newCourse();
  await as(admin, "update public.courses set title = 'Oculto', status = 'draft' where id = $1", [draft]);
  const unapproved = await newCourse();
  await as(admin, "update public.courses set title = 'Sin aprobar', status = 'published', moderation_status = 'not_submitted' where id = $1", [unapproved]);
  const open = await newCohort(course, { capacity: 3 });
  await newCohort(course, { status: "draft" });
  await newCohort(course, { status: "completed" });
  await db.query("insert into public.cohorts(course_id, name, starts_at, ends_at, capacity, status) values ($1, 'Vencido', now() - interval '9 days', now() - interval '1 day', 5, 'open')", [course]);
  const teacher = await newUser();
  await db.query("update public.profiles set full_name = 'Docente Uno', platform_role = 'instructor' where id = $1", [teacher]);
  await db.query("insert into public.cohort_instructors(cohort_id, user_id, assignment_role) values ($1, $2, 'primary')", [open, teacher]);
  const [active, withdrawn] = [await newUser(), await newUser()];
  await enroll(active, open);
  await enroll(withdrawn, open);
  await withdraw((await membershipOf(withdrawn, course)).id);

  const catalog = (await asVisitor("select public.public_catalog() as data"))[0].data;
  assert.equal(catalog.some((item) => ["Oculto", "Sin aprobar"].includes(item.title)), false);
  const shown = catalog.find((item) => item.title === "Visible");
  assert.deepEqual([shown.price_cents, shown.list_price_cents, shown.academic_hours], [6000, 10000, 16]);
  assert.equal(shown.groups.length, 1);
  assert.deepEqual([shown.groups[0].seats_left, shown.groups[0].teacher], [2, "Docente Uno"]);
  const text = JSON.stringify(catalog);
  for (const id of [course, open, teacher, active]) assert.equal(text.includes(id), false, "no expone identificadores");

  for (const table of ["courses", "cohorts", "profiles", "interest_leads"]) await assert.rejects(asVisitor(`select * from public.${table}`), /permission denied/);
  await assert.rejects(as(withdrawn, "select public.join_open_cohort($1)", [open]), /permission denied/, "nadie se matricula solo en un curso sin precio");
  await assert.rejects(db.query("update public.courses set list_price_cents = 5000 where id = $1", [course]), /courses_list_price_check/);
});

test("cualquiera envía el formulario y solo administración lo lee", async () => {
  const insert = "insert into public.interest_leads(full_name, email, profile_type, source) values ('Ana Pérez', 'ana@example.com', 'learner', 'landing')";
  await asVisitor(insert);
  const member = await newUser();
  await as(member, insert);
  assert.equal((await as(member, "select * from public.interest_leads")).length, 0);
  assert.equal((await as(admin, "select * from public.interest_leads")).length, 1);
});
