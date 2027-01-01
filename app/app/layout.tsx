import { PlatformHeartbeat } from "@/features/panel/heartbeat";

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<PlatformHeartbeat /></>;
}
