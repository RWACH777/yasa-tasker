"use client";

import { tr } from "@/lib/i18n";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { piPay } from "@/lib/piClient";
import Link from "next/link";
import { notify } from "@/lib/toast";
import { PI_SUBSCRIPTIONS_ENABLED } from "@/lib/membership";
import { subscribeToMembership } from "@/lib/piSubscription";

const ADMIN_USER_IDS = [
  "6c392b2f-aa45-4943-b610-0331e480daea",
  "43f3c79f-ed30-4808-8273-41e382039f3a",
];

export default function MembershipPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [membership, setMembership] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [txid, setTxid] = useState("");
  const [memo, setMemo] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.user) {
        router.push("/");
        return;
      }

      // Admins can view the membership page freely — no redirect, no payment required

      setUser(session.user);
      
      // Load membership data
      const { data: membershipData } = await supabase
        .from("memberships")
        .select("*")
        .eq("user_id", session.user.id)
        .single();

      setMembership(membershipData);
      
      // Pre-fill memo with MEMBERSHIP-username format
      setMemo(`MEMBERSHIP-${session.user.user_metadata?.username || session.user.id.slice(0, 8)}`);
      
      setLoading(false);
    };

    loadData();
  }, [router]);

  // Initiate the Pi membership payment. All state changes happen server-side
  // in /api/payments/approve + /complete; this only drives the Pi sheet.
  const initiatePiPayment = async () => {
    if (!user) return;
    setPaymentProcessing(true);

    const memoRef = `MEMBERSHIP-${user.user_metadata?.username || user.id.slice(0, 8)}-${Date.now()}`;
    setMemo(memoRef);

    try {
      const { txid: receivedTxid } = await piPay({
        amount: 155, // must equal MEMBERSHIP_PRICE_PI in /api/payments/approve
        memo: memoRef,
        metadata: { membership_payment: true, user_id: user.id },
      });
      setTxid(receivedTxid);
      setSubmitted(true);
      setShowPaymentModal(false);
    } catch (err: any) {
      console.error("Membership payment failed:", err);
      notify(err?.cancelled ? tr("Payment cancelled.") : tr("The payment didn't go through. Please try again."), err?.cancelled ? "info" : "error", err);
    } finally {
      setPaymentProcessing(false);
    }
  };

  // Hidden option: Pi smart-contract subscription (see docs/PI_SUBSCRIPTIONS.md).
  const startSubscription = async () => {
    setSubscribing(true);
    try {
      await subscribeToMembership();
      setSubscribed(true);
      setMembership((m: any) => ({ ...(m || {}), status: "active", last_paid_at: new Date().toISOString() }));
      notify(tr("Your membership is active."), "success");
    } catch (err: any) {
      console.error("Subscription failed:", err);
      notify(tr("The subscription didn't go through. Please try again."), "error", err);
    } finally {
      setSubscribing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txid || !membership) return;

    setSubmitting(true);
    
    try {
      const { error } = await supabase
        .from("memberships")
        .update({
          payment_txid: txid,
          status: "pending_review",
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      if (error) {
        console.error("Error submitting payment:", error);
        notify(tr("We couldn't submit that. Please try again."), "error");
        setSubmitting(false);
        return;
      }

      setSubmitted(true);
    } catch (err) {
      console.error("Error:", err);
      notify(tr("Something went wrong. Please try again."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active": return "text-green-400";
      case "pending_review": return "text-yellow-400";
      case "expired": return "text-red-400";
      default: return "text-white";
    }
  };

  const getNextPaymentDate = () => {
    if (!membership?.started_at) return "N/A";
    const startDate = new Date(membership.started_at);
    const nextDate = new Date(startDate);
    nextDate.setDate(startDate.getDate() + 30);
    return nextDate.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="app-background min-h-screen flex items-center justify-center">
        <div className="glass-card p-8"><p className="glass-text">{tr("Loading membership...")}</p></div>
      </div>
    );
  }

  return (
    <div className="app-background min-h-screen p-4">
      <div className="max-w-md mx-auto pt-8">
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20">
          <h1 className="text-2xl font-bold text-white mb-6 text-center">{tr("Membership")}</h1>

          {/* Status Card */}
          <div className="bg-black/20 rounded-xl p-4 mb-6">
            <div className="flex justify-between items-center mb-3">
              <span className="text-white/60">{tr("Status")}</span>
              <span className={`font-semibold capitalize ${getStatusColor(membership?.status)}`}>
                {membership?.status?.replace("_", " ")}
              </span>
            </div>
            <div className="flex justify-between items-center mb-3">
              <span className="text-white/60">{tr("Started")}</span>
              <span className="text-white">
                {membership?.started_at ? new Date(membership.started_at).toLocaleDateString() : "N/A"}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-white/60">{tr("Next Payment Due")}</span>
              <span className="text-white">{getNextPaymentDate()}</span>
            </div>
          </div>

          {subscribed ? (
            <div className="text-center py-4">
              <p className="text-white font-medium">{tr("Your membership is active.")}</p>
              <p className="text-white/60 text-sm mt-2">{tr("It renews automatically. You can cancel any time in Pi Wallet.")}</p>
            </div>
          ) : submitted ? (
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-white font-medium">{tr("Payment Submitted")}</p>
              <p className="text-white/60 text-sm mt-2">
                {tr("Admin will verify your payment within 24 hours.")}
              </p>
            </div>
          ) : (
            <>
              {PI_SUBSCRIPTIONS_ENABLED && (
                <div className="rounded-xl p-4 mb-6 border border-amber-300/40 bg-amber-300/10">
                  <span className="text-[11px] uppercase tracking-wide text-amber-200 font-semibold">{tr("Recommended")}</span>
                  <h3 className="text-white font-medium mt-1">{tr("Subscribe with Pi smart contract")}</h3>
                  <p className="text-white/70 text-sm mt-1 mb-3">
                    {tr("Pay monthly in Pi through Pi's own subscription contract. It renews automatically, and you can cancel any time in Pi Wallet. No memo or transaction ID to copy.")}
                  </p>
                  <button
                    onClick={startSubscription}
                    disabled={subscribing}
                    className="w-full bg-amber-300 hover:bg-amber-200 text-gray-900 font-semibold py-3 px-6 rounded-xl transition-all disabled:opacity-50"
                  >
                    {subscribing ? tr("Waiting for Pi Wallet...") : tr("Subscribe with Pi")}
                  </button>
                </div>
              )}

              {/* Payment Instructions */}
              <div className="bg-blue-500/10 rounded-xl p-4 mb-6 border border-blue-500/20">
                <h3 className="text-blue-400 font-medium mb-2">{tr("Payment Instructions")}</h3>
                <p className="text-white/80 text-sm mb-3">
                  Send exactly <strong className="text-white">155 π</strong> {tr("using the")} <strong className="text-white">{tr("Pay with Pi")}</strong> button below.
                </p>
                <p className="text-white/80 text-sm mb-2">{tr("With memo:")}</p>
                <div className="bg-black/30 rounded-lg p-3">
                  <span className="text-white font-mono text-sm">{memo}</span>
                </div>
              </div>

              {/* Pi Payment Button */}
              <button
                onClick={initiatePiPayment}
                disabled={paymentProcessing}
                className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-4 px-6 rounded-xl transition-all disabled:opacity-50 mb-4 flex items-center justify-center gap-2"
              >
                {paymentProcessing ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    {tr("Processing...")}
                  </>
                ) : (
                  <>
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                    </svg>
                    {tr("Pay with Pi")}
                  </>
                )}
              </button>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-white/20"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white/10 text-white/60 rounded">{tr("Or submit manually")}</span>
                </div>
              </div>

              {/* Manual Submit Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-white/60 text-sm mb-2">TXID (from your Pi app)</label>
                  <input
                    type="text"
                    value={txid}
                    onChange={(e) => setTxid(e.target.value)}
                    placeholder={tr("Enter transaction ID")}
                    className="w-full bg-black/20 border border-white/20 rounded-lg px-4 py-2 text-white placeholder-white/40 focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-white/60 text-sm mb-2">{tr("Memo Used")}</label>
                  <input
                    type="text"
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                    className="w-full bg-black/20 border border-white/20 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !txid}
                  className="w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold py-3 px-6 rounded-xl transition-all disabled:opacity-50"
                >
                  {submitting ? tr("Submitting...") : tr("Submit Payment")}
                </button>
              </form>
            </>
          )}

          <Link 
            href="/dashboard"
            className="block text-center text-white/60 hover:text-white mt-6 text-sm"
          >
            {tr("Back to Dashboard")}
          </Link>
        </div>
      </div>
    </div>
  );
}
