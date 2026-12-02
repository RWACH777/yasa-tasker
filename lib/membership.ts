/**
 * Membership / subscription switch.
 *
 * The app is free while NEXT_PUBLIC_MEMBERSHIP_ENABLED is anything other than "true":
 * nobody is redirected to /membership, posting and applying are never blocked,
 * and the Membership link is hidden. Set it to "true" to turn the paywall back on.
 */
export const MEMBERSHIP_ENABLED = process.env.NEXT_PUBLIC_MEMBERSHIP_ENABLED === "true";

export const membershipIsExpired = (membership: any): boolean => {
  if (!MEMBERSHIP_ENABLED) return false;

  if (!membership) return true;
  if (membership.status === "expired") return true;
  if (membership.status === "pending_review") return true;

  const baseDate = membership.last_paid_at || membership.started_at || membership.created_at;
  if (!baseDate) return true;

  const daysSinceBase = Math.floor((Date.now() - new Date(baseDate).getTime()) / (1000 * 60 * 60 * 24));
  return daysSinceBase >= 30;
};
