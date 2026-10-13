"use server";

import { redirect } from "next/navigation";
import { getStripeClient } from "@/lib/stripe";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function createCheckoutSession(formData: FormData) {
  const cohortId = String(formData.get("cohortId") ?? "");
  const supabase = await createServerSupabaseClient(); const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth?next=/learn");
  const stripe = getStripeClient(); const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!stripe || !appUrl) redirect("/learn?cohort=payments_not_configured");
  const { data: cohort } = await supabase.from("cohorts").select("id,name,course_id,status,courses(title,price_cents,currency,status)").eq("id", cohortId).eq("status", "open").single();
  const course = cohort ? (Array.isArray(cohort.courses) ? cohort.courses[0] : cohort.courses) : null;
  if (!cohort || !course || course.status !== "published" || course.price_cents <= 0) redirect("/learn?cohort=unavailable");
  const { data: reservationId, error: reserveError } = await supabase.rpc("reserve_paid_cohort", { cohort_uuid: cohortId });
  if (reserveError || !reservationId) redirect("/learn?cohort=full");
  let session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: user.email,
      line_items: [{ quantity: 1, price_data: { currency: course.currency.toLowerCase(), unit_amount: course.price_cents, product_data: { name: course.title, description: cohort.name } } }],
      metadata: { reservation_id: reservationId, user_id: user.id, course_id: cohort.course_id, cohort_id: cohort.id },
      success_url: `${appUrl}/payments/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/learn?cohort=checkout_cancelled`,
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    });
  } catch {
    await supabase.rpc("cancel_checkout_reservation", { reservation_uuid: reservationId });
    redirect("/learn?cohort=checkout_error");
  }
  if (!session.url) redirect("/learn?cohort=checkout_error");
  redirect(session.url);
}
