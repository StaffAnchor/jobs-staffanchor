"use client";

import { useEffect } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

// The StaffAnchor assistant is the one floating contact button on the public site. It is written for job seekers and
// employers who are still choosing, so it stays off the client portal, where people are already working with us (they
// get a "Message your StaffAnchor team" button there instead). If the visitor arrives in the portal from another page, the
// launcher the script already drew is hidden (visibility, so the script's own show/hide still works when they leave).
const onPortal = (p: string | null) => !!p && p.startsWith("/client-portal");

export default function ChatLoader() {
  const off = onPortal(usePathname());
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('body > [style*="2147483000"]').forEach((el) => {
      if (off) el.style.setProperty("visibility", "hidden", "important");
      else el.style.removeProperty("visibility");
    });
  }, [off]);
  if (off) return null;
  return <Script src={`${process.env.NEXT_PUBLIC_CHAT_ORIGIN ?? "https://clients.staffanchor.com"}/sa-chat.js`} data-site="jobs" strategy="afterInteractive" />;
}
