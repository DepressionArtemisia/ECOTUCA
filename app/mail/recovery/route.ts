import { authRecoveryTemplate } from "@/lib/mail/templates";

export function GET() {
  return new Response(authRecoveryTemplate(), {
    headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex, nofollow" }
  });
}
