"use client";

import { FileUp } from "lucide-react";
import { useRef, useState } from "react";
import { EcoButton } from "@/components/brand/eco-button";
import { useAuth } from "@/features/auth/auth-provider";
import { isLessonMaterial, uploadLessonMaterial } from "@/lib/data/uploads";

export function ContentUploadDemo() {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const uploadId = useRef<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading) return;
    const form = event.currentTarget;
    const file = new FormData(form).get("material");
    setUploading(true);
    setMessage("");
    try {
      if (!(file instanceof File) || !(await isLessonMaterial(file))) {
        setMessage("Selecione um arquivo PDF válido de até 50 MB.");
        return;
      }
      if (user?.source === "demo") {
        setMessage("Arquivo validado na demonstração. Nenhum PDF foi enviado.");
        return;
      }
      uploadId.current ??= crypto.randomUUID();
      await uploadLessonMaterial(file, uploadId.current);
      form.reset();
      uploadId.current = null;
      setMessage("Material enviado à coordenação. Ele fica disponível para consulta em Conteúdos.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível enviar o material.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="brand-card p-5 sm:p-7">
      <h2 className="text-card-title">Enviar material de apoio</h2>
      <p className="mt-2 text-sm text-[var(--muted)]">Envie um PDF de até 50 MB para revisão. Compartilhe somente arquivos que você tem autorização para usar.</p>
      <label className="mt-4 block text-sm font-bold">Arquivo PDF
        <input type="file" name="material" accept=".pdf,application/pdf" required disabled={uploading} onChange={() => { uploadId.current = null; setMessage(""); }} className="mt-2 block w-full rounded-lg border border-[var(--control-border)] p-3 text-sm" />
      </label>
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
      <EcoButton className="mt-4" type="submit" disabled={uploading}>
        <FileUp size={16} aria-hidden="true" /> {uploading ? "Enviando…" : "Enviar material"}
      </EcoButton>
    </form>
  );
}
