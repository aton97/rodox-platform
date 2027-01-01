import assert from "node:assert/strict";
import test from "node:test";
import { courseDetail, courseProgram } from "../lib/catalog/course-details.ts";

test("los textos de apoyo se asignan solo al curso que corresponde", () => {
  assert.ok(courseDetail("python-desde-cero"));
  assert.equal(courseDetail("python-desde-cero-3f9a1c"), courseDetail("python-desde-cero"));
  assert.equal(courseDetail("power-bi"), courseDetail("power-bi-practico"));
  assert.equal(courseDetail("sql-server-2026"), undefined);
});

test("el programa del panel tiene prioridad sobre el de la ficha", () => {
  const detail = courseDetail("python-desde-cero");
  const initial = { title: "Introducción", description: "Primera unidad del programa definido por administración.", lessons: [] };
  assert.equal(courseProgram([initial], detail), detail.modules);
  assert.deepEqual(courseProgram([initial]), []);
  assert.deepEqual(courseProgram([{ ...initial, description: "Primer módulo del programa definido por administración." }]), []);
  assert.deepEqual(courseProgram([{ ...initial, lessons: ["Variables"] }], detail), [{ title: "Introducción", description: "", topics: ["Variables"] }]);
});
