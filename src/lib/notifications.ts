import { supabase } from "@/integrations/supabase/client";

interface CreateNotificationParams {
  userIds: string[];
  title: string;
  message: string;
  type: "exam" | "course" | "info";
  relatedId?: string;
}

export const createNotifications = async ({
  userIds,
  title,
  message,
  type,
  relatedId,
}: CreateNotificationParams) => {
  if (userIds.length === 0) return;

  const notifications = userIds.map((userId) => ({
    user_id: userId,
    title,
    message,
    type,
    related_id: relatedId || null,
  }));

  const { error } = await supabase.from("notifications").insert(notifications);

  if (error) {
    console.error("Failed to create notifications:", error);
    throw error;
  }
};

export const notifyStudentsOfNewExam = async (
  courseId: string,
  examTitle: string,
  assignmentId: string,
  startDateTime: string
) => {
  // Get all students enrolled in this course
  const { data: enrollments, error: enrollError } = await supabase
    .from("course_enrollments")
    .select("student_id")
    .eq("course_id", courseId);

  if (enrollError) {
    console.error("Failed to fetch enrollments:", enrollError);
    return;
  }

  if (!enrollments || enrollments.length === 0) {
    return;
  }

  const studentIds = enrollments.map((e) => e.student_id);
  const formattedDate = new Date(startDateTime).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

  await createNotifications({
    userIds: studentIds,
    title: "Nouvel examen disponible",
    message: `L'examen "${examTitle}" est prévu pour le ${formattedDate}`,
    type: "exam",
    relatedId: assignmentId,
  });
};
