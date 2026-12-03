/**
 * AI switch. AI tools are paused unless NEXT_PUBLIC_AI_ENABLED is "true".
 * While paused, the server refuses AI requests (no AI credits are used) and
 * the buttons tell people the feature is in development.
 * To turn AI on: set NEXT_PUBLIC_AI_ENABLED=true in Vercel and redeploy.
 */
export const AI_ENABLED = process.env.NEXT_PUBLIC_AI_ENABLED === "true";

export const AI_PAUSED_MESSAGE = "AI tools are in development and coming soon. Thanks for your patience!";
