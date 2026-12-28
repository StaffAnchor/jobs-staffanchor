"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { type ExistingProfile } from "@/modules/apply/ApplyForm";
import CandidateIntakeForm, { type IntakeExistingRow } from "@/modules/apply/CandidateIntakeForm";
import EmailGate from "@/modules/apply/EmailGate";
import { supabase } from "@/lib/supabaseClient";
import { Spinner } from "@/components/ui/spinner";
import { getOpenJob } from "@/modules/jobs/api";
import Link from "next/link";
import EdgePromo from "@/components/edge/edge-promo";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-24">
          <Spinner className="w-6 h-6 text-slate-400" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ref = searchParams.get("ref");
  // Where to send the candidate right after registration -- e.g. a page that sends a visitor
  // here (`/register?returnTo=/jobs`) so
  // "build a profile" is a fast on-ramp back.
  const returnTo = searchParams.get("returnTo");
  // Set after a paid recruiter call: the profile form then also applies to this role.
  const mandateParam = searchParams.get("mandateId");
  // Arrives pre-filled from the sign-in page when that email had no profile.
  const emailParam = searchParams.get("email")?.trim() ?? "";

  const [loading, setLoading] = useState(true);
  const [roleTitle, setRoleTitle] = useState<string | null>(null);
  useEffect(() => {
    if (!mandateParam) return;
    getOpenJob(mandateParam).then((j) => setRoleTitle(j?.role_title ?? null)).catch(() => {});
  }, [mandateParam]);
  const [existingProfile, setExistingProfile] = useState<ExistingProfile | undefined>(undefined);
  const [gateEmail, setGateEmail] = useState<string | null>(null);

  // A signed-in candidate landing here has already registered -- send them to
  // My Account instead of the anonymous form.
  useEffect(() => {
    let cancelled = false;
    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      if (data.user) {
        router.replace(returnTo || "/candidate-portal");
        return;
      }
      if (!ref) {
        setLoading(false);
        return;
      }
      supabase
        .rpc("get_candidate_for_completion", { p_id: ref })
        .maybeSingle()
        .then(({ data: profileData }) => {
          if (cancelled) return;
          if (profileData) setExistingProfile(profileData as ExistingProfile);
          setLoading(false);
        });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="w-6 h-6 text-slate-400" />
      </div>
    );
  }

  // A `ref` link is a recruiter handing a specific candidate a direct
  // completion link for their existing record. It opens the same short intake
  // as every other entry point, pre-filled; the long profile stays in My Account.
  if (ref && existingProfile) {
    return (
      <>
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          {mandateParam && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-200 bg-teal-50/70 px-4 py-3">
              <p className="text-sm text-teal-900">
                <span className="font-bold">Your AI Recruiter call is booked.</span> Add your CV and details for {roleTitle ? <span className="font-semibold">{roleTitle}</span> : "this role"} so our AI Recruiter has your details.
              </p>
              <Link href={`/jobs/${mandateParam}`} target="_blank" className="text-sm font-semibold text-teal-700 underline">
                View role details
              </Link>
            </div>
          )}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <CandidateIntakeForm
              mandateTitle={roleTitle ?? undefined}
              email={existingProfile.email}
              existing={existingProfile as unknown as IntakeExistingRow}
              completionRef={existingProfile.id}
              mandateId={mandateParam ?? undefined}
              returnTo={returnTo ?? undefined}
            />
          </div>
        </div>
      </>
    );
  }

  const email = gateEmail ?? (/^\S+@\S+\.\S+$/.test(emailParam) ? emailParam : null);

  if (email === null) {
    return (
      <div className="px-4 py-12 sm:px-6">
        <EmailGate initialEmail={emailParam} onNewCandidate={setGateEmail} />
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">Create your profile</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Let&apos;s get you in front of the right roles</h1>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <CandidateIntakeForm email={email} returnTo={returnTo ?? undefined} />
        </div>
        <EdgePromo variant="profile-review" page="register-page" className="mt-6" />
      </div>
    </>
  );
}
