"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, RotateCcw } from "lucide-react";
import { recordingToWav } from "@/lib/voice-wav";
import { posthog } from "@/lib/posthog";
import { APPLY_VOICE_MAX_SECONDS, clearPendingVoice, getPendingVoice, setPendingVoice } from "./applyVoice";

const track = (event: string, props: Record<string, unknown> = {}) => {
  try {
    posthog.capture(event, props);
  } catch {
    /* tracking must never block the form */
  }
};

const PROMPTS = ["Your current role and best result", "Why this role", "When you can join"];

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(new Error("read failed"));
    r.readAsDataURL(blob);
  });

// "Tell us in 60 seconds why you are right for this role." Optional, but recommended: the hiring team hears it with the application.
export default function VoicePitch({ mandateId, afterSubmit }: { mandateId: string; afterSubmit?: { candidateId: string } }) {
  const [state, setState] = useState<"idle" | "recording" | "working" | "done" | "sending" | "sent">("idle");
  // On the thank-you screen: a note that already went with the application means there is nothing more to ask.
  const [alreadySent] = useState(() => !!afterSubmit && !!getPendingVoice(mandateId));
  const [secs, setSecs] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const elapsed = useRef(0);

  // Shown again after Back: bring the note already recorded for this role back, so nothing is lost.
  useEffect(() => {
    track(afterSubmit ? "apply_voice_after_shown" : "apply_voice_shown", { mandate_id: mandateId });
    const p = afterSubmit ? null : getPendingVoice(mandateId);
    if (!p) return;
    try {
      const bin = atob(p.audioBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      setUrl(URL.createObjectURL(new Blob([bytes], { type: p.mime })));
      setState("done");
    } catch {
      /* leave it idle */
    }
  }, [mandateId]);

  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    []
  );

  async function start() {
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("unsupported");
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const mr = new MediaRecorder(s);
      chunks.current = [];
      mr.ondataavailable = (e) => e.data.size > 0 && chunks.current.push(e.data);
      mr.onstop = () => void finish(new Blob(chunks.current, { type: mr.mimeType || "audio/webm" }));
      rec.current = mr;
      mr.start();
      track("apply_voice_started", { mandate_id: mandateId });
      elapsed.current = 0;
      setSecs(0);
      setState("recording");
      timer.current = setInterval(() => {
        elapsed.current += 1;
        setSecs(elapsed.current);
        if (elapsed.current >= APPLY_VOICE_MAX_SECONDS) stop();
      }, 1000);
    } catch {
      track("apply_voice_mic_blocked", { mandate_id: mandateId });
      setError("We could not use your microphone. You can skip this and apply without it.");
      setState("idle");
    }
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
    setState("working");
  }

  async function finish(blob: Blob) {
    try {
      if (elapsed.current < 3) {
        setError("That was very short. Try again, a few sentences is perfect.");
        setState("idle");
        return;
      }
      const wav = await recordingToWav(blob);
      if (wav.size > 2_400_000) throw new Error("too big");
      setPendingVoice({ audioBase64: await toBase64(wav), seconds: elapsed.current, mime: "audio/wav" }, mandateId);
      setUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(wav);
      });
      track("apply_voice_saved", { mandate_id: mandateId, seconds: elapsed.current });
      setState("done");
    } catch {
      setError("We could not save that recording. You can try again or skip it.");
      setState("idle");
    }
  }

  async function sendNow() {
    const p = getPendingVoice(mandateId);
    if (!p || !afterSubmit) return;
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/application-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mandateId, candidateId: afterSubmit.candidateId, voiceNote: { audioBase64: p.audioBase64, seconds: p.seconds } }),
      });
      if (!res.ok) throw new Error("send failed");
      track("apply_voice_after_sent", { mandate_id: mandateId, seconds: p.seconds });
      clearPendingVoice();
      setState("sent");
    } catch {
      setError("We could not send it. Please try again.");
      setState("done");
    }
  }

  function redo() {
    setPendingVoice(null);
    setUrl(null);
    setState("idle");
  }

  if (alreadySent) {
    return (
      <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[13px] font-medium text-emerald-800">Your voice intro went to the recruiter with your application.</p>
    );
  }
  if (state === "sent") {
    return (
      <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[13px] font-medium text-emerald-800">Sent. The recruiter can now hear your voice intro. Thank you.</p>
    );
  }

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
      <p className="text-[15px] font-semibold text-slate-900">{afterSubmit ? "Application sent. Want to stand out? Add a 30-second voice intro." : "Stand out: add a 30-second voice intro"}</p>
      <p className="mt-0.5 text-[13px] text-slate-600">Optional. It goes straight to the recruiter{afterSubmit ? "" : " with your application"}, so they hear you in your own words. English or Hindi, whichever is easier.</p>
      <p className="mt-2 rounded-lg bg-white px-3 py-2 text-[13px] italic text-slate-600 ring-1 ring-blue-100">
        For example: &ldquo;I&apos;m Priya, six years in B2B software sales. Last year I closed 1.2 crore against a 90 lakh target. I can join in 30 days.&rdquo;
      </p>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {state === "idle" && (
          <button type="button" onClick={() => void start()} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-[14px] font-semibold text-white hover:bg-blue-700">
            <Mic className="h-4 w-4" /> Record my voice intro
          </button>
        )}
        {state === "recording" && (
          <>
            <button type="button" onClick={stop} className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-[13px] font-semibold text-white">
              <Square className="h-3.5 w-3.5" /> Stop
            </button>
            <span className="inline-flex items-center gap-1.5 text-[13px] tabular-nums text-slate-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" /> {secs}s · up to {APPLY_VOICE_MAX_SECONDS}s
            </span>
          </>
        )}
        {state === "working" && <span className="text-[13px] text-slate-500">Getting it ready…</span>}
        {state === "sending" && <span className="text-[13px] text-slate-500">Sending…</span>}
        {state === "done" && url && (
          <>
            <audio controls src={url} className="h-9 max-w-full" />
            {afterSubmit && (
              <button type="button" onClick={() => void sendNow()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-blue-700">Send to the recruiter</button>
            )}
            <button type="button" onClick={redo} className="inline-flex items-center gap-1 text-[13px] font-medium text-blue-700 hover:underline">
              <RotateCcw className="h-3.5 w-3.5" /> Record again
            </button>
          </>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
