import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/auth-provider";
import { firstStepsDone, loadMyClass, loadStudentDetails, readAvatar } from "@/lib/data/student-details";

/** Ficha do aluno que está usando o painel. Professor e coordenação não têm ficha. */
export function useStudentDetails() {
  const { user } = useAuth();
  const student = user?.role === "student" && user.source === "supabase" && user.status === "approved";
  const query = useQuery({ queryKey: ["student-details", user?.id], enabled: Boolean(student && user?.id), staleTime: 60000, queryFn: () => loadStudentDetails(user!.id!) });
  const details = query.data;
  return {
    details, query, student,
    needsFirstSteps: student && query.isSuccess && !firstStepsDone(details),
    firstName: details?.preferred_name || (details?.full_name ?? user?.name ?? "").split(" ")[0],
    avatar: readAvatar(details?.avatar)
  };
}

export function useMyClass() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["my-class", user?.id], enabled: user?.role === "student" && user.source === "supabase", staleTime: 300000, queryFn: loadMyClass });
}
