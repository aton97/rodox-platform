import assert from "node:assert/strict";
import test from "node:test";
import { parseLimaInput, toLimaInputValue } from "../lib/datetime.ts";

// Reproduce la zona horaria del servidor de producción.
process.env.TZ = "UTC";

test("las 7:00 p. m. escritas en un formulario son las 7:00 p. m. de Lima", () => {
  assert.equal(new Date("2027-01-11T19:00").toISOString(), "2027-01-11T19:00:00.000Z", "el proceso debe correr en UTC");
  assert.equal(parseLimaInput("2027-01-11T19:00").toISOString(), "2027-01-12T00:00:00.000Z");
});

test("editar y guardar sin cambios no mueve la hora", () => {
  for (const value of ["2027-01-11T19:00", "2027-01-11T00:00", "2026-12-31T23:59"]) {
    assert.equal(toLimaInputValue(parseLimaInput(value)), value);
  }
});

test("rechaza fechas vacías o imposibles", () => {
  for (const value of ["", "mañana", "2027-02-31T10:00", "2027-01-11"]) assert.equal(parseLimaInput(value), null);
});
