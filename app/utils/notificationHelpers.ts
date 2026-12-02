import { SupabaseClient } from "@supabase/supabase-js";

/**
 * Send notification to tasker when a new application is submitted
 */
export const sendApplicationNotification = async (
  supabase: SupabaseClient,
  taskerId: string,
  taskId: string,
  applicationId: string,
  taskTitle: string,
  applicantName: string
) => {
  const message = `📋 New application from ${applicantName} for "${taskTitle}"`;

  console.log("📋 Attempting to send notification with:", {
    taskerId,
    taskId,
    applicationId,
    taskTitle,
    applicantName,
    message,
  });

  const { data, error } = await supabase.from("notifications").insert([
    {
      user_id: taskerId,
      type: "application_received",
      related_task_id: taskId,
      related_application_id: applicationId,
      message,
      read: false,
    },
  ]);

  if (error) {
    console.error("❌ Failed to send application notification:", error);
    console.error("Error details:", JSON.stringify(error, null, 2));
  } else {
    console.log("✅ Application notification sent to tasker");
    console.log("Notification data:", data);
  }

  return !error;
};

/**
 * Send notification to freelancer when application is approved
 */
export const sendApprovalNotification = async (
  supabase: SupabaseClient,
  freelancerId: string,
  taskId: string,
  applicationId: string,
  taskTitle: string
) => {
  const message = `✅ Your application for "${taskTitle}" was approved! Check Messages to communicate with the tasker.`;

  const { error } = await supabase.from("notifications").insert([
    {
      user_id: freelancerId,
      type: "application_approved",
      related_task_id: taskId,
      related_application_id: applicationId,
      message,
      read: false,
    },
  ]);

  if (error) {
    console.error("❌ Failed to send approval notification:", error);
  } else {
    console.log("✅ Approval notification sent to freelancer");
  }

  return !error;
};

/**
 * Send notification to freelancer when application is denied
 */
export const sendDenialNotification = async (
  supabase: SupabaseClient,
  freelancerId: string,
  taskId: string,
  applicationId: string,
  taskTitle: string
) => {
  const message = `❌ Your application for "${taskTitle}" was denied. Try applying to other tasks!`;

  const { error } = await supabase.from("notifications").insert([
    {
      user_id: freelancerId,
      type: "application_denied",
      related_task_id: taskId,
      related_application_id: applicationId,
      message,
      read: false,
    },
  ]);

  if (error) {
    console.error("❌ Failed to send denial notification:", error);
  } else {
    console.log("✅ Denial notification sent to freelancer");
  }

  return !error;
};

/**
 * Send notification to both tasker and freelancer when task is completed
 */
export const sendCompletionNotification = async (
  supabase: SupabaseClient,
  taskerId: string,
  freelancerId: string,
  taskId: string,
  taskTitle: string
) => {
  const taskerMessage = `✅ Task "${taskTitle}" marked as completed!`;
  const freelancerMessage = `✅ Task "${taskTitle}" completed! Great work!`;

  // Send to tasker
  await supabase.from("notifications").insert([
    {
      user_id: taskerId,
      type: "task_completed",
      related_task_id: taskId,
      message: taskerMessage,
      read: false,
    },
  ]);

  // Send to freelancer
  await supabase.from("notifications").insert([
    {
      user_id: freelancerId,
      type: "task_completed",
      related_task_id: taskId,
      message: freelancerMessage,
      read: false,
    },
  ]);

  console.log("✅ Completion notifications sent to both parties");
};

/**
 * Load notifications for a user
 */
export const loadNotifications = async (supabase: SupabaseClient, userId: string) => {
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("❌ Failed to load notifications:", error);
    return [];
  }

  return data || [];
};

/**
 * Mark notification as read
 */
export const markNotificationAsRead = async (supabase: SupabaseClient, notificationId: string) => {
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("id", notificationId);

  if (error) {
    console.error("❌ Failed to mark notification as read:", error);
  }

  return !error;
};

/**
 * Delete notification
 */
export const deleteNotification = async (supabase: SupabaseClient, notificationId: string) => {
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", notificationId);

  if (error) {
    console.error("❌ Failed to delete notification:", error);
  }

  return !error;
};

/**
 * Close the loop for applicants who were not picked: mark their applications
 * as denied and tell them the task went to someone else.
 */
export const notifyUnselectedApplicants = async (
  supabase: SupabaseClient,
  taskId: string,
  approvedApplicationId: string,
  taskTitle: string
) => {
  const { data: others, error } = await supabase
    .from("applications")
    .select("id, applicant_id")
    .eq("task_id", taskId)
    .eq("status", "pending")
    .neq("id", approvedApplicationId);

  if (error || !others || others.length === 0) return 0;

  await supabase
    .from("applications")
    .update({ status: "denied" })
    .in("id", others.map((a) => a.id));

  await supabase.from("notifications").insert(
    others.map((a) => ({
      user_id: a.applicant_id,
      type: "application_denied",
      related_task_id: taskId,
      related_application_id: a.id,
      message: `"${taskTitle}" was given to another freelancer. Thanks for applying — keep an eye out for new tasks!`,
      read: false,
    }))
  );

  return others.length;
};
