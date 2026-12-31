"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, UserPlus } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { whatsappChatLink } from "@/lib/whatsapp-chat";

type Team = { clientName: string; members: unknown[]; pending: unknown[]; canInvite: boolean };

// Shown on the portal home while the client is the only person on their account and has no invite waiting.
// Colleagues sign in with just their work email, so this is the quickest way to get the rest of the hiring team looking at the shortlist.
export default function InviteNudge({ teamHref }: { teamHref: string }) {
  const [team, setTeam] = useState<Team | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;
      const res = await fetch("/api/client/team", { headers: { Authorization: `Bearer ${session.access_token}` } });
      if (!res.ok) return;
      const json = (await res.json()) as Team;
      if (live) setTeam(json);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  if (!team || team.members.length + team.pending.length > 1) return null;

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 px-5 py-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
          <UserPlus className="h-4 w-4" />
        </span>
        <div>
          <p className="text-[14px] font-semibold text-slate-900">Hiring with others on your team?</p>
          <p className="mt-0.5 text-[13px] text-slate-600">
            Invite a colleague so they can review the same shortlists and give their feedback. They sign in with just their work email, no password.
          </p>
        </div>
      </div>
      {team.canInvite ? (
        <Link href={teamHref} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-[13px] font-medium text-white hover:bg-indigo-500">
          Invite a colleague <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      ) : (
        <a
          href={whatsappChatLink(`Hi StaffAnchor, please add a colleague to our ${team.clientName} account. Their email: `)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-[13px] font-medium text-white hover:bg-indigo-500"
        >
          Ask StaffAnchor to add a colleague <ArrowRight className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
}
