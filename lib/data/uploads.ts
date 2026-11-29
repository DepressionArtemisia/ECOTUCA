import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const bucket = "lesson-materials";
const pdfType = "application/pdf";
export const maxLessonMaterialBytes = 50 * 1024 * 1024;

export type LessonMaterial = {
  id: string;
  owner_id: string;
  path: string;
  file_size: number | null;
  created_at: string;
};

export async function isLessonMaterial(file: File) {
  return file.size > 0 && file.size <= maxLessonMaterialBytes
    && await file.slice(0, 5).text() === "%PDF-";
}

export async function uploadLessonMaterial(file: File, id: string) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("O envio de arquivos está indisponível.");
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) throw new Error("Entre com uma conta aprovada para enviar um material.");
  const slug = file.name.normalize("NFD").replace(/\p{M}/gu, "").replace(/\.pdf$/i, "")
    .replace(/[^a-z0-9._-]+/gi, "-").toLowerCase().slice(0, 90) || "material";
  const path = `${user.id}/${id}-${slug}.pdf`;
  const storage = supabase.storage.from(bucket);
  const { error } = await storage.upload(path, file, { contentType: pdfType });
  if (error) {
    const { data: existing } = await storage.info(path);
    if (existing?.size !== file.size) throw new Error("Não foi possível armazenar o arquivo. Tente novamente.");
  }
  const { error: registrationError } = await supabase.from("media_assets").upsert({
    id, owner_id: user.id, bucket, path, file_type: pdfType, file_size: file.size
  }, { onConflict: "id", ignoreDuplicates: true });
  if (registrationError) throw new Error("O PDF foi armazenado, mas a entrega à coordenação não foi confirmada. Tente novamente com o mesmo arquivo.");
}

export async function listLessonMaterials(): Promise<LessonMaterial[]> {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("A conexão com a plataforma está indisponível.");
  const { data, error } = await supabase.from("media_assets").select("id, owner_id, path, file_size, created_at")
    .eq("bucket", bucket).eq("file_type", pdfType).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return (data ?? []).filter((row) => row.owner_id && row.path.startsWith(`${row.owner_id}/${row.id}-`));
}

export async function downloadLessonMaterial(material: LessonMaterial) {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("A conexão com a plataforma está indisponível.");
  const { data, error } = await supabase.storage.from(bucket).download(material.path);
  if (error || !data) throw new Error("Não foi possível baixar o PDF.");
  const href = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = href;
  link.download = lessonMaterialName(material);
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export function lessonMaterialName(material: LessonMaterial) {
  return material.path.slice(`${material.owner_id}/${material.id}-`.length);
}
