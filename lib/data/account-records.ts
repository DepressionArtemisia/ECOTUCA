import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function connection() {
  const client = createSupabaseBrowserClient();
  if (!client) throw new Error("Banco indisponível.");
  return client;
}

export async function listAccountNotices(userId: string) {
  const { data, error } = await connection().from("notifications")
    .select("id, title, message, read_at, created_at, type, href").eq("user_id", userId)
    .order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function countUnreadNotices(userId: string) {
  const { count, error } = await connection().from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function markNoticesRead(userId: string, id?: string) {
  let query = connection().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  if (id) query = query.eq("id", id);
  const { error } = await query;
  if (error) throw error;
}

export type Certificate = {
  id: string; userId: string; trackId: string | null; number: string; issuedAt: string | null; title: string; holder: string; hours: number | null; revoked: boolean;
};

export async function listAccountCertificates(userId?: string): Promise<Certificate[]> {
  let query = connection().from("certificates")
    .select("id, user_id, track_id, certificate_number, issued_at, holder_name, track_title, workload_hours, revoked_at, learning_tracks(title)")
    .order("issued_at", { ascending: false }).limit(200);
  if (userId) query = query.eq("user_id", userId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id, userId: row.user_id, trackId: row.track_id, number: row.certificate_number, issuedAt: row.issued_at,
    title: row.track_title ?? (Array.isArray(row.learning_tracks) ? row.learning_tracks[0] : row.learning_tracks as { title: string } | null)?.title ?? "Certificado ECOTUCA",
    holder: row.holder_name ?? "", hours: row.workload_hours === null ? null : Number(row.workload_hours), revoked: Boolean(row.revoked_at)
  }));
}
