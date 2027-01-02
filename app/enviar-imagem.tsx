"use client";

import { useState, type ChangeEvent } from "react";
import { createClient } from "@/lib/supabase/client";

// Reduz a foto (máx. 1600px) antes do envio.
async function reduzir(arquivo: File) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(img.width * escala);
  tela.height = Math.round(img.height * escala);
  const ctx = tela.getContext("2d")!;
  ctx.drawImage(img, 0, 0, tela.width, tela.height);
  const gerar = (tipo: string) => new Promise<Blob | null>((ok) => tela.toBlob(ok, tipo, 0.85));
  let blob = await gerar("image/webp");
  if (blob?.type !== "image/webp") {
    // Navegador sem WebP: usa JPG com fundo branco.
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, tela.width, tela.height);
    blob = await gerar("image/jpeg");
  }
  if (!blob) throw new Error("imagem inválida");
  return blob;
}

export default function EnviarImagem({ rotulo, inicial, nome, aoEnviar }: {
  rotulo: string;
  inicial?: string | null;
  nome?: string; // campo oculto para formulários
  aoEnviar?: (url: string) => void | Promise<unknown>;
}) {
  const [url, setUrl] = useState(inicial ?? "");
  const [previa, setPrevia] = useState(inicial ?? "");
  const [msg, setMsg] = useState("");

  async function escolher(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    setPrevia(URL.createObjectURL(arquivo));
    setMsg("Enviando...");
    try {
      const blob = await reduzir(arquivo);
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      const caminho = `${user!.id}/${crypto.randomUUID()}.${blob.type.split("/")[1]}`;
      const bucket = supabase.storage.from("offfood-imagens");
      const { error } = await bucket.upload(caminho, blob, { contentType: blob.type });
      if (error) throw error;
      const publica = bucket.getPublicUrl(caminho).data.publicUrl;
      setUrl(publica);
      setMsg("Imagem enviada.");
      await aoEnviar?.(publica);
    } catch {
      setPrevia(url);
      setMsg("Não foi possível enviar. Use uma foto JPG, PNG ou WebP.");
    }
  }

  return (
    <div className="space-y-2 text-sm">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {previa && <img src={previa} alt="Pré-visualização" className="h-28 w-full rounded-xl bg-neutral-100 object-contain" />}
      <label className="block cursor-pointer rounded-xl border-2 border-dashed border-marca py-3 text-center font-semibold text-marca focus-within:ring-2">
        📷 {rotulo}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={escolher} disabled={msg === "Enviando..."} className="sr-only" />
      </label>
      {nome && <input type="hidden" name={nome} value={url} />}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
