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

/**
 * Pi smart-contract subscriptions for membership (HIDDEN).
 *
 * Pi's Subscription contract is Testnet-only (v1) as of Dec 2026 and will be
 * replaced before Mainnet. The option only appears when BOTH the membership
 * switch and NEXT_PUBLIC_PI_SUBSCRIPTIONS_ENABLED are "true", and a service id
 * from the Developer Portal is set. See docs/PI_SUBSCRIPTIONS.md.
 */
export const PI_SUBSCRIPTIONS_ENABLED =
  MEMBERSHIP_ENABLED &&
  process.env.NEXT_PUBLIC_PI_SUBSCRIPTIONS_ENABLED === "true" &&
  !!process.env.NEXT_PUBLIC_PI_SUBSCRIPTION_SERVICE_ID;
