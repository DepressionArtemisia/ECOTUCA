import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { MessageCenter } from "@/features/messages/message-center";
import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export default function MessagesPage() {
  if (!shouldEnforceAppAccess()) notFound();
  return <AppShell title="Mensagens"><Suspense><MessageCenter /></Suspense></AppShell>;
}
