import { listCohorts, listPendingReviews, type ReviewItem } from "@/lib/data/coursework";

export type TeacherOverview =
  | { state: "ready"; cohorts: Awaited<ReturnType<typeof listCohorts>>; queue: ReviewItem[] }
  | { state: "not_configured" }
  | { state: "error"; message: string };

export async function loadTeacherOverview(): Promise<TeacherOverview> {
  try {
    const [cohorts, queue] = await Promise.all([listCohorts(), listPendingReviews()]);
    return { state: "ready", cohorts, queue };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && ["42P01", "PGRST205", "PGRST202"].includes(String(error.code))) {
      return { state: "not_configured" };
    }
    return { state: "error", message: "Não foi possível carregar suas turmas e entregas agora." };
  }
}
