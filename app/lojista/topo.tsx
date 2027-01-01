"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LogoCabecalho } from "../logo";
import type { MinhaLoja } from "./painel";

export default function Topo({ loja }: { loja: MinhaLoja }) {
  const router = useRouter();
  const online = loja.aberta && loja.status === "ativa";
  async function alternar() {
    const { error } = await createClient().from("lojas").update({ aberta: !loja.aberta }).eq("id", loja.id);
    if (!error) router.refresh();
  }
  return (
    <header className="flex items-center gap-3 border-b border-neutral-100 py-3">
      <LogoCabecalho />
      <div className="min-w-0">
        <h1 className="font-black">Painel do Lojista</h1>
        <button type="button" onClick={alternar} aria-pressed={loja.aberta} title="Abrir ou fechar a loja" className="flex max-w-full items-center gap-1 text-xs">
          <span className="truncate">{loja.nome}</span>
          <span className={`size-2 shrink-0 rounded-full ${online ? "bg-beneficio" : "bg-neutral-400"}`} />
          <strong>{online ? "Online" : "Offline"}</strong>
        </button>
      </div>
    </header>
  );
}
