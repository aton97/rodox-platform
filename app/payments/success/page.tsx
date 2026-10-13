import { CheckCircle2 } from "lucide-react";
import Link from "next/link";

export default function PaymentSuccessPage() {
  return <main className="payment-result"><CheckCircle2/><span className="eyebrow">Pago recibido</span><h1>Estamos confirmando tu matrícula.</h1><p>Stripe notificará a RODOx mediante un webhook firmado. Tu curso aparecerá en el calendario apenas finalice la confirmación.</p><Link className="button" href="/learn/calendar">Ver mi calendario</Link></main>;
}
