"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import EnviarImagem from "../enviar-imagem";

type Produto = { id: string; nome: string; imagem_url: string | null };

// Upload de logotipo, capa e fotos do cardápio de uma loja pelo admin.
export default function Fotos({ loja }: { loja: { id: string; logo_url: string | null; capa_url: string | null } }) {
  const [produtos, setProdutos] = useState<Produto[]>();
  const [urls, setUrls] = useState({ logo_url: loja.logo_url, capa_url: loja.capa_url });
  const [msg, setMsg] = useState("");
  const [aberto, setAberto] = useState(false);

  async function abrir(estaAberto: boolean) {
    setAberto(estaAberto);
    if (!estaAberto || produtos) return;
    const { data, error } = await createClient().from("produtos").select("id, nome, imagem_url").eq("loja_id", loja.id).order("nome");
    if (error) setMsg("Não foi possível carregar o cardápio.");
    else setProdutos(data);
  }

  async function salvar(tabela: "lojas" | "produtos", id: string, coluna: string, url: string) {
    // O select confirma que alguma linha foi realmente alterada (RLS).
    const { data, error } = await createClient().from(tabela).update({ [coluna]: url }).eq("id", id).select("id");
    const falhou = error || !data?.length;
    setMsg(falhou ? "Não foi possível salvar a foto." : "Foto salva.");
    if (falhou) return;
    if (tabela === "lojas") setUrls((u) => ({ ...u, [coluna]: url }));
    else setProdutos((lista) => lista?.map((p) => (p.id === id ? { ...p, imagem_url: url } : p)));
  }

  return (
    <details className="mt-3 border-t pt-2" onToggle={(e) => abrir(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">📷 Fotos da loja e do cardápio</summary>
      {aberto && (
        <div className="mt-2 space-y-3">
          <EnviarImagem rotulo="Enviar logotipo" inicial={urls.logo_url} aoEnviar={(u) => salvar("lojas", loja.id, "logo_url", u)} />
          <EnviarImagem rotulo="Enviar capa da loja" inicial={urls.capa_url} aoEnviar={(u) => salvar("lojas", loja.id, "capa_url", u)} />
          <h3 className="font-bold">Cardápio</h3>
          {produtos?.length === 0 && <p>Esta loja ainda não cadastrou produtos.</p>}
          {produtos?.map((p) => (
            <EnviarImagem key={p.id} rotulo={`Foto: ${p.nome}`} inicial={p.imagem_url} aoEnviar={(u) => salvar("produtos", p.id, "imagem_url", u)} />
          ))}
          {msg && <p role="status">{msg}</p>}
        </div>
      )}
    </details>
  );
}
