import { listActivityReviews } from "@/lib/data/course";
import { listCohorts, listPendingReviews, type ReviewItem } from "@/lib/data/coursework";

export type TeacherOverview =
  | { state: "ready"; cohorts: Awaited<ReturnType<typeof listCohorts>>; queue: ReviewItem[] }
  | { state: "not_configured" }
  | { state: "error"; message: string };

export async function loadTeacherOverview(): Promise<TeacherOverview> {
  try {
    const [cohorts, assignments, activities] = await Promise.all([listCohorts(), listPendingReviews(), listActivityReviews()]);
    const queue = [...assignments, ...activities.map((item) => ({
      id: `${item.activity_id}:${item.student_id}`, assignment: item.activity, cohort_id: "", cohort: item.lesson,
      student: item.student, submitted_at: item.submitted_at, body: null
    }))].sort((a, b) => a.submitted_at.localeCompare(b.submitted_at));
    return { state: "ready", cohorts, queue };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && ["42P01", "PGRST205", "PGRST202"].includes(String(error.code))) {
      return { state: "not_configured" };
    }
    return { state: "error", message: "Não foi possível carregar suas turmas e entregas agora." };
  }
}
