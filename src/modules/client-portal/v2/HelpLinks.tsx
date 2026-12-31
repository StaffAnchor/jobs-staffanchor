"use client";

import { MessageCircle } from "lucide-react";
import { whatsappChatLink } from "@/lib/whatsapp-chat";

// One-tap ways for a client to reach StaffAnchor. Both open WhatsApp with the message already typed, so the client only taps
// Send: nothing is sent from here and nothing is stored.

const first = (name: string) => name.trim().split(/\s+/)[0] || name;

/** "Ask about Atul": a question about one person on the shortlist. */
export function AskAboutButton({ name, roleTitle, className = "" }: { name: string; roleTitle: string; className?: string }) {
  const text = `Hi StaffAnchor, a question about ${name} for the ${roleTitle} role: `;
  return (
    <a
      href={whatsappChatLink(text)}
      target="_blank"
      rel="noopener noreferrer"
      title={`Ask your StaffAnchor team about ${name} on WhatsApp`}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-[#e4dccd] bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 hover:bg-[#f3eee4] ${className}`}
    >
      <MessageCircle className="h-3.5 w-3.5" /> Ask about {first(name)}
    </a>
  );
}

/** "Message your StaffAnchor team": for the page header, general help or a change to the brief. */
export function TeamHelpLink({ roleTitle, className = "" }: { roleTitle?: string; className?: string }) {
  const text = roleTitle ? `Hi StaffAnchor, about the ${roleTitle} role: ` : "Hi StaffAnchor, I have a question about my hiring: ";
  return (
    <a
      href={whatsappChatLink(text)}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 rounded-xl border border-[#e3ddd1] bg-white px-3.5 py-2 text-[13px] font-medium text-slate-700 hover:bg-[#f4efe6] ${className}`}
    >
      <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> Message your StaffAnchor team
    </a>
  );
}
