import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export async function listAccountNotices(userId: string) {
  const client = createSupabaseBrowserClient();
  if (!client) throw new Error("Banco indisponível.");
  const { data, error } = await client.from("notifications")
    .select("id, title, message, read_at, created_at").eq("user_id", userId)
    .order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return data ?? [];
}

export async function listAccountCertificates(userId: string) {
  const client = createSupabaseBrowserClient();
  if (!client) throw new Error("Banco indisponível.");
  const { data, error } = await client.from("certificates")
    .select("id, certificate_number, issued_at, learning_tracks(title)").eq("user_id", userId)
    .order("issued_at", { ascending: false }).limit(50);
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id as string,
    number: row.certificate_number as string,
    issuedAt: row.issued_at as string | null,
    title: (Array.isArray(row.learning_tracks) ? row.learning_tracks[0] : row.learning_tracks)?.title ?? "Certificado ECOTUCA"
  }));
}
