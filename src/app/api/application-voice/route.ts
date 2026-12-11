import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { waitUntil } from "@vercel/functions";
import { saveApplicationVoice } from "@/lib/application-voice";

export const runtime = "nodejs";

// A voice intro added right AFTER the application was sent (from the thank-you screen).
// The candidate id is a private id the browser only has because it just applied, and we additionally require that
// the application is under an hour old and that no voice note exists yet, so this cannot overwrite or decorate old applications.
const FRESH_MS = 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Not available right now." }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { mandateId?: string; candidateId?: string; voiceNote?: { audioBase64?: unknown; seconds?: unknown } } | null;
  const mandateId = body?.mandateId;
  const candidateId = body?.candidateId;
  if (!mandateId || !candidateId || !UUID.test(mandateId) || !UUID.test(candidateId) || !body?.voiceNote) {
    return NextResponse.json({ error: "Missing details." }, { status: 400 });
  }
  const audio = body.voiceNote.audioBase64;
  if (typeof audio !== "string" || audio.length < 1000 || audio.length > 3_400_000) {
    return NextResponse.json({ error: "That recording could not be used." }, { status: 400 });
  }

  const admin = createSupabaseClient(url, key);
  const { data: link } = await admin.from("candidate_mandate_links").select("created_at").eq("mandate_id", mandateId).eq("candidate_id", candidateId).maybeSingle();
  if (!link || Date.now() - new Date(link.created_at as string).getTime() > FRESH_MS) {
    return NextResponse.json({ error: "This application is too old to add a voice note to." }, { status: 403 });
  }
  const { data: existing } = await admin.from("application_voice_notes").select("id").eq("mandate_id", mandateId).eq("candidate_id", candidateId).maybeSingle();
  if (existing) return NextResponse.json({ ok: true, already: true });

  waitUntil(
    saveApplicationVoice(admin, { mandateId, candidateId, voice: { audioBase64: audio, seconds: body.voiceNote.seconds, mime: "audio/wav" } }).catch((e) => console.error("Late voice note save failed", e))
  );
  return NextResponse.json({ ok: true });
}
