// RODOx opera en hora de Lima. Los campos datetime-local no incluyen zona horaria,
// así que siempre se interpretan aquí y nunca con la zona del servidor (UTC en Vercel).
export const TIME_ZONE = "America/Lima";

const inputFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Convierte una fecha guardada en el valor que espera un campo datetime-local. */
export function toLimaInputValue(value: string | Date) {
  return inputFormat.format(new Date(value)).replace(" ", "T");
}

/** Interpreta el valor de un campo datetime-local como hora de Lima. Devuelve null si no es válido. */
export function parseLimaInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}:00-05:00`);
  if (Number.isNaN(parsed.valueOf())) return null;
  return toLimaInputValue(parsed) === value ? parsed : null;
}
