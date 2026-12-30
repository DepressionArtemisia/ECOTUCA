import { accountHome, type CurrentUser } from "@/lib/data/auth";
import { getAccessDecision, getAppAccessRequirement } from "@/lib/auth/access-policy";

export function destinationFor(user: CurrentUser, next: string | null) {
  if (!next?.startsWith("/app/") || next.includes("\\")) return accountHome(user);
  const destination = new URL(next, window.location.origin);
  if (destination.origin !== window.location.origin || !getAppAccessRequirement(destination.pathname)
    || !getAccessDecision(user, destination.pathname).allowed) return accountHome(user);
  return destination.pathname + destination.search + destination.hash;
}
