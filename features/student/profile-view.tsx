"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useStudentDetails } from "./use-student";

const StudentProfile = dynamic(() => import("./student-profile").then((module) => module.StudentProfile));

// O aluno edita a própria ficha. Os outros perfis veem o resumo da conta.
export function ProfileView({ fallback }: { fallback: ReactNode }) {
  return useStudentDetails().student ? <StudentProfile fallback={fallback} /> : fallback;
}
