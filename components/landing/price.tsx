import { formatPrice, type PublicCourse } from "@/lib/catalog/courses";
import styles from "./public.module.css";

export function Price({ course, note }: { course: Pick<PublicCourse, "price_cents" | "list_price_cents" | "currency">; note?: string }) {
  if (!course.price_cents) return <div className={styles.price}><strong className={styles.ask}>Consulta el precio</strong></div>;
  return <div className={styles.price}>
    <strong>{formatPrice(course.price_cents, course.currency)}</strong>
    {course.list_price_cents ? <s aria-label={`Precio regular ${formatPrice(course.list_price_cents, course.currency)}`}>{formatPrice(course.list_price_cents, course.currency)}</s> : null}
    {note ? <span>{note}</span> : null}
  </div>;
}
