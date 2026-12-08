"use client";

import { tr } from "@/lib/i18n";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { PROFILE_COLUMNS } from "@/lib/profileColumns";
import Link from "next/link";
import BackButton from "@/app/components/BackButton";

interface TaskDetails {
  id: string;
  title: string;
  budget: number;
  poster_id: string;
  assignee_id?: string;
  status: string;
}

interface FreelancerDetails {
  id: string;
  username: string;
  freelancer_username?: string;
}

export default function PaymentPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const taskId = searchParams.get("task");
  const returnUrl = searchParams.get("return") || "/dashboard";

  const [task, setTask] = useState<TaskDetails | null>(null);
  const [freelancer, setFreelancer] = useState<FreelancerDetails | null>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState<number>(0);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletRevealed, setWalletRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<string>("");


  const taskAmount = customAmount || task?.budget || 0;

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    if (user && taskId) {
      loadTaskDetails();
    }
  }, [user, taskId]);

  const loadUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select(PROFILE_COLUMNS)
        .eq("id", session.user.id)
        .single();

      const userData = profile || {
        id: session.user.id,
        username: session.user.user_metadata?.username || session.user.email?.split("@")[0] || "User",
        wallet_address: session.user.user_metadata?.wallet_address || null,
      };

      setUser(userData);
    } else {
      setError(tr("Please login first"));
      setLoading(false);
    }
  };

  const loadTaskDetails = async () => {
    try {
      // Load task
      const { data: taskData, error: taskError } = await supabase
        .from("tasks")
        .select("*")
        .eq("id", taskId)
        .single();

      if (taskError || !taskData) {
        setError(tr("Task not found"));
        setLoading(false);
        return;
      }

      setTask(taskData);
      setCustomAmount(Number(taskData.budget) || 0);

      // Verify user is the task poster
      if (taskData.poster_id !== user.id) {
        setError(tr("Only the task poster can make payments"));
        setLoading(false);
        return;
      }

      let freelancerId = taskData.assignee_id;

      if (!freelancerId) {
        const { data: approvedApplication } = await supabase
          .from("applications")
          .select("applicant_id")
          .eq("task_id", taskId)
          .eq("status", "approved")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        freelancerId = approvedApplication?.applicant_id;
      }

      if (freelancerId) {
        const { data: freelancerData } = await supabase
          .from("profiles")
          .select("id, username, freelancer_username")
          .eq("id", freelancerId)
          .single();

        if (freelancerData) setFreelancer(freelancerData);

        // Fetch wallet via secure API (only visible to task poster)
        try {
          const { data: { session } } = await supabase.auth.getSession();
          const walletRes = await fetch(`/api/payment/freelancer-wallet?taskId=${taskId}`, {
            headers: { Authorization: `Bearer ${session?.access_token}` },
          });
          if (walletRes.ok) {
            const wd = await walletRes.json();
            setWalletAddress(wd.wallet_address || null);
          }
        } catch (_) {}
      }

      // Check if payment already completed
      if (taskData.payment_status === "completed") {
        setPaymentStatus("success");
      }

      setLoading(false);
    } catch (err) {
      console.error("Error loading task:", err);
      setError(tr("Failed to load task details"));
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen glass-dark flex items-center justify-center">
        <div className="glass-card p-8">
          <div className="glass-loading mx-auto mb-4"></div>
          <p className="glass-text-accent">{tr("Loading payment details...")}</p>
        </div>
      </div>
    );
  }

  if (error && !task) {
    return (
      <div className="min-h-screen glass-dark flex items-center justify-center">
        <div className="glass-card p-8 max-w-md">
          <div className="text-4xl mb-4 text-center">⚠️</div>
          <h2 className="text-xl font-bold text-red-400 mb-4 text-center">{tr("Error")}</h2>
          <p className="glass-text mb-6">{error}</p>
          <Link href={returnUrl as any} className="glass-button glass-button-primary w-full block text-center">
            {tr("Go Back")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen glass-dark app-background">
      {/* Header */}
      <div className="glass-nav sticky top-0 z-50 p-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <BackButton href={returnUrl} label="Back" />
          <h1 className="text-lg font-bold">{tr("Payment Details")}</h1>
          <div className="w-8"></div>
        </div>
      </div>

      <div className="max-w-lg mx-auto p-4 pt-6">

        {/* Task & Freelancer Info */}
        <div className="glass-card p-5 mb-4">
          <h2 className="text-base font-semibold glass-text-accent mb-3">{tr("Payment Summary")}</h2>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="glass-text-muted text-sm">{tr("Task")}</span>
              <span className="glass-text text-sm text-right max-w-[60%]">{task?.title}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="glass-text-muted text-sm">{tr("To")}</span>
              <span className="glass-text text-sm font-semibold">
                {freelancer?.freelancer_username || freelancer?.username || "Unknown"}
              </span>
            </div>
            <div className="flex justify-between items-center border-t border-white/10 pt-3">
              <span className="glass-text-muted text-sm">{tr("Amount to Send")}</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(Number(e.target.value))}
                  className="glass-input w-24 px-2 py-1 text-right text-sm"
                />
                <span className="text-yellow-400 font-bold">π</span>
              </div>
            </div>
          </div>
        </div>


        {/* Freelancer Wallet Address — secure, visible only to this tasker */}
        <div className="glass-card p-5 mb-4">
          <h2 className="text-base font-semibold glass-text-accent mb-1">{tr("Freelancer Wallet Address")}</h2>
          <p className="text-xs glass-text-muted mb-3">{tr("Copy this address and use it in your Pi Wallet to send payment.")}</p>

          {walletAddress ? (
            <div className="space-y-3">
              <div className="bg-black/30 rounded-lg p-3 border border-white/10 flex items-center justify-between gap-2">
                <p className="text-xs font-mono glass-text break-all flex-1">
                  {walletRevealed
                    ? walletAddress
                    : walletAddress.slice(0, 6) + "••••••...••••••" + walletAddress.slice(-6)}
                </p>
                <button
                  onClick={() => setWalletRevealed((v) => !v)}
                  className="text-xs glass-text-muted whitespace-nowrap"
                >
                  {walletRevealed ? tr("Hide") : tr("Show")}
                </button>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(walletAddress);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2500);
                }}
                className={`glass-button w-full py-3 text-sm font-semibold transition-all ${copied ? "glass-button-primary" : ""}`}
              >
                {copied ? "✅ Copied!" : "📋 Copy Wallet Address"}
              </button>
            </div>
          ) : (
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
              <p className="text-yellow-400 text-sm">
                {tr("⚠️ Freelancer has not saved a wallet address yet. Ask them to open their profile in YASA Tasker and add their Pi wallet address under “Payment Information”.")}
              </p>
            </div>
          )}
        </div>

        {/* How to Pay Instructions */}
        <div className="glass-card p-5 mb-4">
          <h2 className="text-base font-semibold glass-text-accent mb-3">{tr("How to Pay")}</h2>
          <ol className="space-y-2 text-sm glass-text-muted">
            <li className="flex gap-2"><span className="text-yellow-400 font-bold">1.</span> {tr("Copy the wallet address above")}</li>
            <li className="flex gap-2"><span className="text-yellow-400 font-bold">2.</span> {tr("Open your")} <strong className="glass-text">{tr("Pi Wallet")}</strong> {tr("app")}</li>
            <li className="flex gap-2"><span className="text-yellow-400 font-bold">3.</span> {tr("Send")} <strong className="text-yellow-400">{taskAmount} π</strong> {tr("to the copied address")}</li>
            <li className="flex gap-2"><span className="text-yellow-400 font-bold">4.</span> {tr("Come back to your Profile → Active Tasks")}</li>
            <li className="flex gap-2"><span className="text-yellow-400 font-bold">5.</span> {tr("Click")} <strong className="glass-text">{tr("Complete")}</strong> {tr("and paste the Transaction ID to verify")}</li>
          </ol>
        </div>

        {error && (
          <div className="glass-card p-4 mb-4 border-red-500/30 bg-red-500/10">
            <p className="text-red-400 text-sm">⚠️ {error}</p>
          </div>
        )}

        <Link
          href={returnUrl as any}
          className="glass-button w-full text-center block py-3"
        >
          {tr("← Back to Chat")}
        </Link>

        <p className="text-center text-xs glass-text-muted mt-4">
          {tr("Payment is verified on the Pi Network Mainnet blockchain.")}
        </p>
      </div>
    </div>
  );
}
