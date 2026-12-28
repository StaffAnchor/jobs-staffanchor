// The two ways to apply: free (we call only if the profile matches) or ₹199 (our AI Recruiter calls within 3 working days
// whether or not the role is a match, refunded if we miss that). One place for the price, the deadline and the wording.
export const PAID_CALL_RUPEES = 199;
export const PAID_CALL_PAISE = PAID_CALL_RUPEES * 100;
export const PAID_CALL_WORKING_DAYS = 3;

// The ₹199 call bought without a role ("for future roles") is tracked like any paid call, through a link to this on-hold
// placeholder mandate in the CRM. It is never shown on the site.
export const PROFILE_CALL_MANDATE_ID = "00000000-0000-4000-8000-00000000ca11";

export const COPY = {
  freeTitle: "Apply free",
  freeLine: "We'll call you if your profile matches this role.",
  paidTitle: `Apply + AI Recruiter call · ₹${PAID_CALL_RUPEES}`,
  paidCardTitle: "Apply + AI Recruiter call",
  paidPrice: `₹${PAID_CALL_RUPEES}`,
  paidLine: `Our AI Recruiter calls you within ${PAID_CALL_WORKING_DAYS} working days, match or not.`,
  refundLine: `No call within ${PAID_CALL_WORKING_DAYS} working days? Full refund. A profile discussion, not a job guarantee.`,
  whyLabel: `Why ₹${PAID_CALL_RUPEES}?`,
  whyLine: `₹${PAID_CALL_RUPEES} (GST included) pays for a one-to-one profile call with our AI Recruiter, and keeps these calls for people who are serious about this role or future ones.`,
  // The two compact buttons (sticky bar, list cards): a bold name and a small line saying what you get.
  listFree: "Apply free",
  listFreeSub: "We call if you match",
  listPaid: "Apply + AI Recruiter call",
  listPaidSub: `₹${PAID_CALL_RUPEES} · call in ${PAID_CALL_WORKING_DAYS} working days`,
  listLine: "Free: we call if you match · Paid: a guaranteed call",
  doneFree: "Application received. If your profile matches, a recruiter will call you. If it doesn't, we'll keep your profile for future roles.",
  donePaid: `Payment received. Our AI Recruiter will call you within ${PAID_CALL_WORKING_DAYS} working days to understand your profile, whether or not it matches this role.`,
  profileTitle: "Want a call with our AI Recruiter about future roles?",
  profileLine: `Not applying to a role yet? Our AI Recruiter phones you within ${PAID_CALL_WORKING_DAYS} working days to understand what you want next, so StaffAnchor can match you to roles as they open.`,
  profileDone: `Booked. Our AI Recruiter will call you within ${PAID_CALL_WORKING_DAYS} working days to understand your profile and the roles that could suit you next.`,
  cardTitle: "Want a guaranteed call?",
  cardButton: "Get on a call with our AI Recruiter",
};

// The end of the Nth working day (Mon to Fri) after `from`, in Indian time.
export function dueDate(from: Date, workingDays = PAID_CALL_WORKING_DAYS): Date {
  const IST = 5.5 * 3600_000;
  const d = new Date(from.getTime() + IST);
  let left = workingDays;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6) left -= 1;
  }
  d.setUTCHours(23, 59, 0, 0);
  return new Date(d.getTime() - IST);
}
