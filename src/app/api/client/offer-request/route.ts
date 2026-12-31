import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { getClientContext } from "@/lib/client-auth";

export const runtime = "nodejs";

// A client asked us to make an offer to someone they are interviewing. Like an interview request, this is a thing they are
// waiting on us for, so the team gets an email (the in-app notification is made by the database function). Internal only.
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

export async function POST(req: NextRequest) {
  const ctx = await getClientContext(req.headers.get("authorization"));
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status });

  const { linkId } = (await req.json().catch(() => ({}))) as { linkId?: string };
  if (!linkId) return NextResponse.json({ error: "linkId is required" }, { status: 400 });

  const { data: link } = await ctx.admin
    .from("candidate_mandate_links")
    .select("id, mandate_id, client_offer_intent_at, candidates(full_name), mandates(role_title, client_id)")
    .eq("id", linkId)
    .single();
  const mand = link?.mandates as unknown as { role_title: string; client_id: string | null } | null;
  const cand = link?.candidates as unknown as { full_name: string } | null;
  if (!link || !mand || mand.client_id !== ctx.clientId || !cand) return NextResponse.json({ error: "Not found" }, { status: 404 });
  // Only for a request made in the last few minutes, so this cannot be used to email the team again later.
  const at = link.client_offer_intent_at ? new Date(link.client_offer_intent_at as string).getTime() : 0;
  if (!at || Date.now() - at > 5 * 60_000) return NextResponse.json({ ok: true, sent: 0 });

  // Assigned recruiters; fall back to admins if nobody is assigned.
  const { data: assigned } = await ctx.admin.from("mandate_assignments").select("freelancer_id").eq("mandate_id", link.mandate_id);
  const ids = (assigned ?? []).map((a) => a.freelancer_id as string);
  let { data: staff } = ids.length ? await ctx.admin.from("profiles").select("email").in("id", ids) : { data: [] as { email: string | null }[] };
  if (!staff || staff.length === 0) {
    ({ data: staff } = await ctx.admin.from("profiles").select("email").eq("role", "admin"));
  }
  // The owner always gets a copy, so a client's interview or offer request never depends on who is assigned to the role.
  const owner = process.env.CLIENT_DECISION_EMAIL_TO || "gagan@staffanchor.com";
  const to = Array.from(new Set([...(staff ?? []).map((s) => s.email).filter((e): e is string => !!e), owner]));
  if (to.length === 0) return NextResponse.json({ ok: true, sent: 0 });

  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;
  if (!gmailUser || !gmailPass) return NextResponse.json({ ok: false, skipped: "Email not configured" });

  const crm = process.env.NEXT_PUBLIC_CRM_URL ?? "https://clients.staffanchor.com";
  const url = `${crm}/mandates/${link.mandate_id}`;
  try {
    const transporter = nodemailer.createTransport({ service: "gmail", auth: { user: gmailUser, pass: gmailPass } });
    await transporter.sendMail({
      from: `"StaffAnchor" <${gmailUser}>`,
      to: to.join(", "),
      subject: `Client wants to make an offer to ${cand.full_name} for ${mand.role_title}`,
      text: `${ctx.clientName} (${ctx.email}) asked us to make an offer to ${cand.full_name} for ${mand.role_title}.\n\nSpeak to ${cand.full_name}, then confirm the offer on the role page: ${url}\n`,
      html: `<p><strong>${esc(ctx.clientName)}</strong> (${esc(ctx.email)}) asked us to make an offer to <strong>${esc(cand.full_name)}</strong> for <strong>${esc(mand.role_title)}</strong>.</p><p>Speak to ${esc(cand.full_name)}, then <a href="${url}">confirm the offer</a> on the role page.</p>`,
    });
  } catch (e) {
    console.error("Offer-request email failed", e);
    return NextResponse.json({ error: "Could not send the email." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, sent: to.length });
}
