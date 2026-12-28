import { SITE } from "@/lib/jobs-server";
import { COMBO_FROM_RUPEES, MOCK_INTERVIEW_RUPEES, RESUME_FROM_RUPEES } from "@/lib/edge-prices";
import { PAID_CALL_RUPEES, PAID_CALL_WORKING_DAYS } from "@/lib/paid-call";

// Structured data for the Edge and resume pages, so search engines and AI assistants can read what is offered, for whom
// and at what price. Only facts that are on the pages themselves: no ratings or reviews, because there are none to show.

const ORG = { "@type": "Organization", "@id": `${SITE}/#org`, name: "StaffAnchor", url: "https://www.staffanchor.com", logo: `${SITE}/Staffanchor_Logo.svg` };
const GAGAN = { "@type": "Person", "@id": `${SITE}/#gagan`, name: "Gagan Sharma", jobTitle: "Founder, StaffAnchor", image: `${SITE}/gagan-sharma.jpg`, worksFor: { "@id": `${SITE}/#org` }, description: "Has built and led sales teams for 15+ years and managed ₹100-150 Cr+ in revenue." };

const price = (n: number) => ({ "@type": "Offer", priceCurrency: "INR", price: String(n), availability: "https://schema.org/InStock" });
const range = (low: number, high: number) => ({ "@type": "AggregateOffer", priceCurrency: "INR", lowPrice: String(low), highPrice: String(high) });
const service = (name: string, type: string, description: string, url: string, offers: unknown) => ({
  "@type": "Service",
  name,
  serviceType: type,
  description,
  url,
  provider: { "@id": `${SITE}/#org` },
  areaServed: { "@type": "Country", name: "India" },
  audience: { "@type": "Audience", audienceType: "Sales and revenue professionals" },
  offers,
});

export const faqJsonLd = (items: { q: string; a: string }[]) => ({
  "@type": "FAQPage",
  mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
});

export function edgeJsonLd(faq: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      ORG,
      GAGAN,
      service("Interview Preparation + Job Strategy for sales roles", "Interview coaching", "A 60 or 90-minute 1:1 video session: interview preparation, a full mock interview loop for the sales or leadership role you are targeting, a plain debrief on where you would be screened out and how to fix it, and a job strategy for your next role. Priced by years of experience and length.", `${SITE}/edge/book/mock-interview`, range(MOCK_INTERVIEW_RUPEES, 7500)),
      service("Interview Prep + Job Strategy + Resume Rebuild", "Career coaching and resume writing", "The 60 or 90-minute 1:1 interview preparation and job strategy session plus a resume written for your experience level, delivered as Word and PDF. Priced by experience level and length, 20% off the two together.", `${SITE}/edge/book/job-search-strategy`, range(COMBO_FROM_RUPEES, 9200)),
      service("Resume Writing for sales professionals", "Resume writing", "A professionally written, ATS-friendly resume delivered as Word and PDF, priced by years of experience: early stage, mid level and senior / CXO.", `${SITE}/resume-writing`, range(RESUME_FROM_RUPEES, 4000)),
      service("AI Recruiter call", "AI Recruiter profile conversation", `Apply to a role and StaffAnchor's AI Recruiter phones you within ${PAID_CALL_WORKING_DAYS} working days for a one-to-one profile conversation, whether or not that role is a match. Refunded if we miss it.`, `${SITE}/jobs`, price(PAID_CALL_RUPEES)),
      faqJsonLd(faq),
    ],
  };
}

export function resumeJsonLd(faq: { q: string; a: string }[]) {
  const tier = (name: string, p: number) => ({ ...price(p), name });
  return {
    "@context": "https://schema.org",
    "@graph": [
      ORG,
      service("Resume Writing for sales professionals", "Resume writing", "A professionally written, ATS-friendly resume delivered as Word and PDF. First draft within 3 working days of your details.", `${SITE}/resume-writing`, [tier("Early Stage (0-5 years)", 2000), tier("Mid Level (6-12 years)", 3000), tier("Senior / CXO (13+ years)", 4000)]),
      faqJsonLd(faq),
    ],
  };
}
