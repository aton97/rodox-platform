"use client";

import { useTransition } from "react";
import { BookOpen, FileText, Play, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";

type CourseOption = { id: string; title: string };
type CohortOption = { id: string; name: string; course_id: string };
type SessionOption = { id: string; title: string; starts_at: string; course_id: string; cohort_id: string };

type Props = {
 courses: CourseOption[];
 cohorts: CohortOption[];
 sessions: SessionOption[];
 selectedCourse?: string;
 selectedCohort?: string;
 selectedSession?: string;
};

export function AttendanceSelector({ courses, cohorts, sessions, selectedCourse = "", selectedCohort = "", selectedSession = "" }: Props) {
 const router = useRouter();
 const [isPending, startTransition] = useTransition();
 const visibleCohorts = selectedCourse ? cohorts.filter((cohort) => cohort.course_id === selectedCourse) : [];
 const visibleSessions = selectedCohort ? sessions.filter((session) => session.cohort_id === selectedCohort) : [];

 function navigate(course: string, cohort = "", session = "") {
  const params = new URLSearchParams();
  if (course) params.set("course", course);
  if (cohort) params.set("cohort", cohort);
  if (session) params.set("session", session);
  const query = params.toString();
  startTransition(() => router.push(`/admin/attendance${query ? `?${query}` : ""}`));
 }

 return <div className={`admin-attendance-selector${isPending ? " is-loading" : ""}`} aria-busy={isPending}>
  <label><BookOpen/><select value={selectedCourse} aria-label="Seleccionar curso" disabled={isPending} onChange={(event) => navigate(event.target.value)}><option value="">Selecciona un curso</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></label>
  <label><UsersRound/><select value={selectedCohort} aria-label="Seleccionar sección" disabled={!selectedCourse || isPending} onChange={(event) => navigate(selectedCourse, event.target.value)}><option value="">{selectedCourse ? "Selecciona una sección" : "Primero selecciona un curso"}</option>{visibleCohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}</select></label>
  <label><FileText/><select value={selectedSession} aria-label="Seleccionar clase" disabled={!selectedCohort || isPending} onChange={(event) => navigate(selectedCourse, selectedCohort, event.target.value)}><option value="">{selectedCohort ? "Selecciona una clase" : "Primero selecciona una sección"}</option>{visibleSessions.map((session) => <option key={session.id} value={session.id}>{session.title} · {new Intl.DateTimeFormat("es-PE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(session.starts_at))}</option>)}</select></label>
  <button type="button" className="button button--primary" disabled={!selectedSession || isPending} onClick={() => navigate(selectedCourse, selectedCohort, selectedSession)}><Play/>{isPending ? "Cargando..." : "Abrir registro"}</button>
 </div>;
}
