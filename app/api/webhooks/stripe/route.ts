import type Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const stripe = getStripeClient(); const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET; const supabase = createSupabaseAdminClient();
  if (!stripe || !webhookSecret || !supabase) return Response.json({ error: "Billing is not configured" }, { status: 503 });
  const signature = request.headers.get("stripe-signature"); if (!signature) return Response.json({ error: "Missing signature" }, { status: 400 });
  const rawBody = await request.text();
  let event: Stripe.Event;
  try { event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret); }
  catch { return Response.json({ error: "Invalid signature" }, { status: 400 }); }
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    if (session.payment_status !== "paid" || !session.metadata?.reservation_id || session.amount_total == null || !session.currency) return Response.json({ error: "Incomplete paid session" }, { status: 400 });
    const { data, error } = await supabase.rpc("fulfill_paid_cohort", { reservation_uuid: session.metadata.reservation_id, stripe_session_id: session.id, paid_amount: session.amount_total, paid_currency: session.currency });
    if (error || !["fulfilled", "already_processed"].includes(String(data))) return Response.json({ error: "Fulfillment failed" }, { status: 500 });
  }
  return Response.json({ received: true });
}
