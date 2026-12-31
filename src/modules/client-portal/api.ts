import { supabase } from "@/lib/supabaseClient";
import type { ClientOverview, RoleBoard } from "@/modules/client-portal/v2/types";

export type ClientMandate = {
  id: string;
  role_title: string;
  category: string | null;
  sub_domain: string | null;
  city: string | null;
  status: string;
  job_description: string | null;
  budget_min: number | null;
  budget_max: number | null;
  experience_min: number | null;
  experience_max: number | null;
  created_at: string;
  shortlisted_count: number;
};

export type AiPassport = {
  headline?: string;
  compensation_line?: string;
  targets_line?: string;
  stability_line?: string;
  resume_highlights?: string[];
  profile_incomplete?: boolean;
};

export type ShortlistCandidate = {
  link_id: string;
  mandate_id: string;
  role_title: string;
  candidate_id: string;
  full_name: string;
  current_job_title: string | null;
  current_employer: string | null;
  current_location: string | null;
  total_experience_years: number | null;
  expected_fixed_ctc: number | null;
  expected_variable_ctc: number | null;
  category: string | null;
  sub_domain: string | null;
  secondary_sub_domains: string[] | null;
  industries: string[] | null;
  ai_summary: string | null;
  ai_passport: AiPassport | null;
  overall_recommendation: string | null;
  verified_relocation: string | null;
  verified_notice: string | null;
  notice_period: string | null;
  resume_file_url: string | null;
  stage: string;
  client_feedback: string | null;
  requested_interview_at: string | null;
  confirmed_interview_at: string | null;
};

export async function getOrCreateMyClientId(): Promise<string> {
  const { data, error } = await supabase.rpc("get_or_create_my_client_user");
  if (error) throw new Error(error.message);
  return data as string;
}

export async function listMyMandates(): Promise<ClientMandate[]> {
  const { data, error } = await supabase.rpc("get_my_client_mandates");
  if (error) throw new Error(error.message);
  return (data ?? []) as ClientMandate[];
}

export async function getMyShortlist(mandateId: string): Promise<ShortlistCandidate[]> {
  const { data, error } = await supabase.rpc("get_my_client_shortlist", { p_mandate_id: mandateId });
  if (error) throw new Error(error.message);
  return (data ?? []) as ShortlistCandidate[];
}

export async function submitMyFeedback(linkId: string, feedback: string, interviewAt?: string): Promise<void> {
  if (feedback === "offer_intent") {
    const { error } = await supabase.rpc("submit_my_client_offer_intent", { p_link_id: linkId });
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase.rpc("submit_my_client_feedback", {
    p_link_id: linkId,
    p_feedback: feedback,
    p_interview_at: interviewAt ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function submitMyPass(linkId: string, reason: string, note?: string): Promise<void> {
  const { error } = await supabase.rpc("submit_my_client_pass", { p_link_id: linkId, p_reason: reason, p_note: note?.trim() || null });
  if (error) throw new Error(error.message);
}

export async function getResumeSignedUrl(resumeFileUrl: string): Promise<string | null> {
  // Served by our own API route: a client's database session cannot see the
  // shortlist tables, so the access check happens server-side.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return null;
  try {
    const res = await fetch("/api/client/resume-url", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ path: resumeFileUrl }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { url?: string };
    return json.url ?? null;
  } catch {
    return null;
  }
}

// Admin preview: same check as above, but authorised by the preview token instead of a client session.
export function previewResumeUrlGetter(token: string) {
  return async (resumeFileUrl: string): Promise<string | null> => {
    try {
      const res = await fetch("/api/client/resume-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: resumeFileUrl, previewToken: token }),
      });
      if (!res.ok) return null;
      return ((await res.json()) as { url?: string }).url ?? null;
    } catch {
      return null;
    }
  };
}

// The one-page summary StaffAnchor wrote and a recruiter approved for a candidate on this client's shortlist. Null until approved.
export type OnePager = {
  brief: {
    headline: string;
    summary: string;
    selling: string[];
    strengths: string[];
    probe: string[];
    logistics: { notice: string | null; pay: string | null; relocation: string | null; city: string | null };
    recruiter_take: string | null;
    signals: string[];
  };
  approved_at: string;
};

export async function getMyOnePager(candidateId: string): Promise<OnePager | null> {
  const { data, error } = await supabase.rpc("get_my_client_onepager", { p_candidate: candidateId });
  if (error || !data) return null;
  return data as OnePager;
}

export function previewOnePagerGetter(token: string) {
  return async (candidateId: string): Promise<OnePager | null> => {
    const { data, error } = await supabase.rpc("preview_client_onepager", { p_token: token, p_candidate: candidateId });
    if (error || !data) return null;
    return data as OnePager;
  };
}

// Self-service hiring-brief intake for a client who already has portal
// access -- same review-gate as the public shareable link (submit_employer_
// inquiry / the token flow): this always lands in employer_inquiries, never
// directly in mandates, so a recruiter still has to review and explicitly
// click "Create Mandate" in the CRM. Company name and contact details are
// resolved server-side from the caller's own client_users row, so the client
// can't spoof a different client's identity.
export async function submitMyMandateRequest(payload: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase.rpc("submit_my_client_mandate_request", { payload });
  if (error) throw new Error(error.message);
  return data as string;
}

export type MandateOptionSets = {
  selling_style: { value: string; label: string }[];
  industries: { value: string; label: string }[];
  languages: { value: string; label: string }[];
};

const EMPTY_OPTION_SETS: MandateOptionSets = { selling_style: [], industries: [], languages: [] };

// Same shared mandate_option_sets table that backs the CRM's mandate forms
// and the public staffanchor.com mandate-request page -- one source of
// truth for these three option lists across all three surfaces.
export async function getMandateOptionSets(): Promise<MandateOptionSets> {
  const { data, error } = await supabase.rpc("get_mandate_option_sets");
  if (error) throw new Error(error.message);
  return {
    selling_style: data?.selling_style ?? [],
    industries: data?.industries ?? [],
    languages: data?.languages ?? [],
  };
}
export { EMPTY_OPTION_SETS };

export async function getClientOverview(): Promise<ClientOverview> {
  const { data, error } = await supabase.rpc("get_my_client_overview");
  if (error) throw new Error(error.message);
  const d = (data ?? {}) as Partial<ClientOverview>;
  return { mandates: d.mandates ?? [], upcoming: d.upcoming ?? [] };
}

export async function getRoleBoard(mandateId: string): Promise<RoleBoard> {
  const { data, error } = await supabase.rpc("get_my_client_role_board", { p_mandate_id: mandateId });
  if (error) throw new Error(error.message);
  const d = data as RoleBoard | null;
  if (!d?.role) throw new Error("This role could not be loaded.");
  return { role: d.role, candidates: d.candidates ?? [] };
}

// Admin preview: the same two screens a client sees, read with a short-lived token minted in the CRM by an admin.
// Nothing here writes anything.
export async function getPreviewOverview(token: string): Promise<ClientOverview> {
  const { data, error } = await supabase.rpc("preview_client_overview", { p_token: token });
  if (error) throw new Error(error.message);
  const d = (data ?? {}) as Partial<ClientOverview>;
  return { mandates: d.mandates ?? [], upcoming: d.upcoming ?? [] };
}

export async function getPreviewRoleBoard(token: string, mandateId: string): Promise<RoleBoard> {
  const { data, error } = await supabase.rpc("preview_client_role_board", { p_token: token, p_mandate_id: mandateId });
  if (error) throw new Error(error.message);
  const d = data as RoleBoard | null;
  if (!d?.role) throw new Error("This role could not be loaded.");
  return { role: d.role, candidates: d.candidates ?? [] };
}
