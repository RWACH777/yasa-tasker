"use client";

import { tr } from "@/lib/i18n";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import { PROFILE_COLUMNS } from "@/lib/profileColumns";
import Sidebar from "@/app/components/Sidebar";
import { markNotificationsRead } from "@/lib/markRead";
import BackButton from "@/app/components/BackButton";
import { Menu as MenuIcon } from "lucide-react";
import { notify } from "@/lib/toast";
import { closedTaskMessage, fetchTaskStatus, isTaskOpen } from "@/lib/taskStatus";

interface Application {
  id: string;
  applicant_id: string;
  applicant_name: string;
  applicant_skills: string;
  applicant_experience: string;
  applicant_description: string;
  created_at: string;
}

interface Notification {
  id: string;
  user_id: string;
  type: string;
  related_task_id?: string;
  related_application_id?: string;
  message: string;
  read: boolean;
  created_at: string;
}

export default function NotificationsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
  const [applicationLoading, setApplicationLoading] = useState(false);

  useEffect(() => {
    const init = async () => {
      // Check if user is logged in
      const { data } = await supabase.auth.getSession();
      if (!data.session?.user) {
        router.push("/");
        return;
      }

      // Load user profile
      const { data: profile } = await supabase
        .from("profiles")
        .select(PROFILE_COLUMNS)
        .eq("id", data.session.user.id)
        .single();

      if (profile) {
        setUser(profile);
        await loadNotifications(data.session.user.id);
      }
      setLoading(false);
    };

    init();
  }, []);

  const loadNotifications = async (userId: string) => {
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    setNotifications(data || []);

    // Opening this page counts as seeing them: clear the badge in the database.
    // The list keeps its "new" highlight for this visit.
    if ((data || []).some((n) => !n.read)) markNotificationsRead();
  };

  const markAsRead = async (notificationId: string) => {
    await markNotificationsRead(notificationId);

    setNotifications(
      notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      )
    );
  };

  const deleteNotification = async (notificationId: string) => {
    await supabase
      .from("notifications")
      .delete()
      .eq("id", notificationId);

    setNotifications(notifications.filter((n) => n.id !== notificationId));
  };

  const handleOpenChat = async (notification: Notification) => {
    // Get the tasker ID from the related task
    if (notification.related_task_id) {
      const { data: task } = await supabase
        .from("tasks")
        .select("poster_id")
        .eq("id", notification.related_task_id)
        .single();

      if (task) {
        await markAsRead(notification.id);
        router.push(`/chat?user=${task.poster_id}&task=${notification.related_task_id}`);
      }
    }
  };

  const loadApplicationDetails = async (notification: Notification) => {
    if (!notification.related_application_id) return;

    setApplicationLoading(true);
    const { data } = await supabase
      .from("applications")
      .select("*")
      .eq("id", notification.related_application_id)
      .single();

    if (data) {
      setSelectedApplication(data);
    }
    setApplicationLoading(false);
  };

  const handleNotificationClick = async (notification: Notification) => {
    setSelectedNotification(notification);
    await markAsRead(notification.id);
    
    // Load application details if it's an application notification
    if (notification.type === "application_received") {
      await loadApplicationDetails(notification);
    }
  };

  const handleApproveApplication = async (applicationId: string, applicantId: string) => {
    // Get taskId from selectedApplication if available, otherwise from notification
    let taskId = selectedNotification?.related_task_id;
    
    if (!taskId && selectedApplication) {
      // Fetch the application to get task_id
      const { data: appData } = await supabase
        .from("applications")
        .select("task_id")
        .eq("id", applicationId)
        .single();
      taskId = appData?.task_id;
    }

    if (!taskId) {
      return;
    }

    // Approving an old application must not reopen an assigned or completed task.
    const status = await fetchTaskStatus(taskId);
    if (status && !isTaskOpen(status)) {
      notify(closedTaskMessage(status), "info");
      return;
    }

    // Update application status
    await supabase
      .from("applications")
      .update({ status: "approved" })
      .eq("id", applicationId);

    // Update task status to active
    await supabase
      .from("tasks")
      .update({ status: "active", assignee_id: applicantId })
      .eq("id", taskId);

    // Send notification to freelancer
    await supabase.from("notifications").insert([
      {
        user_id: applicantId,
        type: "application_approved",
        related_task_id: taskId,
        related_application_id: applicationId,
        message: `✅ Your application was approved! Check Messages to communicate with the tasker.`,
        read: false,
      },
    ]);

    // Send system message to chat
    if (user?.id) {
      const systemMessage = {
        task_id: taskId,
        sender_id: user.id,
        receiver_id: applicantId,
        text: "✅ Application approved - chat started",
        created_at: new Date().toISOString(),
      };
      await supabase.from("messages").insert([systemMessage]);
    }

    // Close detail view and redirect to chat
    setSelectedNotification(null);
    setSelectedApplication(null);
    
    setTimeout(() => {
      router.push(`/chat?user=${applicantId}&task=${taskId}`);
    }, 500);
  };

  const handleDenyApplication = async (applicationId: string) => {
    if (!selectedNotification?.related_task_id || !selectedApplication) return;

    // Update application status
    await supabase
      .from("applications")
      .update({ status: "denied" })
      .eq("id", applicationId);

    // Send notification to freelancer
    await supabase.from("notifications").insert([
      {
        user_id: selectedApplication.applicant_id,
        type: "application_denied",
        related_task_id: selectedNotification.related_task_id,
        related_application_id: applicationId,
        message: `❌ Your application was denied. Try applying to other tasks!`,
        read: false,
      },
    ]);

    // Close detail view and refresh
    setSelectedNotification(null);
    setSelectedApplication(null);
    await loadNotifications(user.id);
  };

  if (loading) {
    return (
      <div className="app-background min-h-screen text-white flex items-center justify-center">
        <p className="glass-text">{tr("Loading notifications...")}</p>
      </div>
    );
  }

  return (
    <div className="app-background min-h-screen text-white flex flex-col items-center px-4 py-10">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNotificationsClick={() => {}}
      />

      {/* Navigation Bar */}
      <div className="w-full max-w-3xl mb-5 flex justify-between items-center gap-3">
        <div className="flex items-center gap-3">
          <BackButton href="/dashboard" />
          <h1 className="page-title">{tr("Notifications")}</h1>
        </div>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="icon-btn"
          aria-label={tr("Open menu")}
        >
          <MenuIcon size={19} />
        </button>
      </div>

      {/* Notifications List or Detail View */}
      <div className="w-full max-w-3xl glass-modal p-6">
        {selectedNotification ? (
          // Detail View
          <div className="space-y-4">
            <BackButton
              label="All notifications"
              onClick={() => {
                setSelectedNotification(null);
                setSelectedApplication(null);
              }}
            />

            {selectedNotification.type === "application_received" && selectedApplication ? (
              // Application Details for Tasker
              <div className="space-y-4 mt-4">
                <div className="glass-panel p-4 space-y-4">
                  {/* Freelancer Name */}
                  <div>
                    <p className="text-xs glass-text-muted mb-1">{tr("Freelancer Name")}</p>
                    <p className="text-lg font-semibold glass-text-accent">{selectedApplication.applicant_name}</p>
                  </div>

                  {/* Skills */}
                  <div>
                    <p className="text-xs glass-text-muted mb-1">{tr("Skills")}</p>
                    <p className="text-sm glass-text">{selectedApplication.applicant_skills}</p>
                  </div>

                  {/* Experience */}
                  <div>
                    <p className="text-xs glass-text-muted mb-1">{tr("Experience")}</p>
                    <p className="text-sm glass-text">{selectedApplication.applicant_experience}</p>
                  </div>

                  {/* Application Description */}
                  <div>
                    <p className="text-xs glass-text-muted mb-1">{tr("Application Message")}</p>
                    <p className="text-sm glass-text-muted glass-list-item p-3">
                      {selectedApplication.applicant_description}
                    </p>
                  </div>

                  {/* Applied Date */}
                  <div>
                    <p className="text-xs glass-text-muted">
                      Applied on {new Date(selectedApplication.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                {/* Approve and Deny Buttons */}
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => handleApproveApplication(selectedApplication.id, selectedApplication.applicant_id)}
                    className="flex-1 glass-button glass-button-success px-4 py-3 text-sm font-semibold"
                  >
                    {tr("✅ Approve")}
                  </button>
                  <button
                    onClick={() => handleDenyApplication(selectedApplication.id)}
                    className="flex-1 glass-button glass-button-danger px-4 py-3 text-sm font-semibold"
                  >
                    {tr("❌ Deny")}
                  </button>
                </div>
              </div>
            ) : (
              // Freelancer Notification View
              <div className="glass-panel p-4">
                <h3 className="text-lg font-semibold glass-text-accent mb-3">
                  {selectedNotification.type === "application_approved" ? "✅ Approved" : "❌ Denied"}
                </h3>
                <p className="text-sm glass-text-muted mb-4">
                  {selectedNotification.message}
                </p>
                <p className="text-xs glass-text-muted opacity-60">
                  {new Date(selectedNotification.created_at).toLocaleString()}
                </p>

                {selectedNotification.type === "application_approved" && (
                  <button
                    onClick={() => handleOpenChat(selectedNotification)}
                    className="w-full mt-4 glass-button glass-button-primary px-4 py-2 text-sm font-semibold"
                  >
                    {tr("💬 Open Chat")}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          // List View
          <>
            {notifications.length === 0 ? (
              <p className="glass-text-muted text-center py-8">{tr("No notifications yet")}</p>
            ) : (
              <div className="space-y-3">
                {notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-4 rounded-xl border transition ${
                      notif.read
                        ? "glass-list-item"
                        : "glass-list-item border-blue-400/50 bg-gradient-to-r from-blue-500/20 to-transparent"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-4">
                      <button
                        onClick={() => handleNotificationClick(notif)}
                        className="flex-1 text-left hover:opacity-80 transition"
                      >
                        <p className="text-sm glass-text">{notif.message}</p>
                        <p className="text-xs glass-text-muted opacity-60 mt-2">
                          {new Date(notif.created_at).toLocaleString()}
                        </p>
                      </button>
                      <button
                        onClick={() => deleteNotification(notif.id)}
                        className="glass-close text-xs font-semibold flex-shrink-0"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
