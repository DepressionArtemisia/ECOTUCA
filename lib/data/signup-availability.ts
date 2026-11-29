import { shouldEnforceAppAccess } from "@/lib/auth/runtime";

export function signupAvailability() {
  if (process.env.ENABLE_SUPABASE_SIGNUP_WRITES === "true" && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() && process.env.ECOTUCA_SIGNUP_FINGERPRINT_KEY?.trim()) return "open";
  return shouldEnforceAppAccess() ? "closed" : "preview";
}
