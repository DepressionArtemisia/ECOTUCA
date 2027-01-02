"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useAuth } from "@/features/auth/auth-provider";
import { useStudentDetails } from "./use-student";

const StudentProfile = dynamic(() => import("./student-profile").then((module) => module.StudentProfile));

// O aluno edita a própria ficha; professor e coordenação, nome e telefone. Os outros perfis veem o resumo da conta.
export function ProfileView({ fallback, staff }: { fallback: ReactNode; staff: ReactNode }) {
  const { user } = useAuth();
  const isStaff = user?.source === "supabase" && user.status === "approved" && ["teacher", "admin", "super_admin"].includes(user.role);
  return useStudentDetails().student ? <StudentProfile fallback={fallback} /> : isStaff ? staff : fallback;
}
