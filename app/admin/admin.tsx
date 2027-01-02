"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Fotos from "./fotos";
import { linkWhatsApp, noAviso, type ResumoFundador } from "@/lib/fundadores";

type Loja = {
  id: string; nome: string; segmento: string; bairro: string | null; whatsapp: string; status: string;
  aberta: boolean; fundador: boolean; pausada_ate: string | null; motivo_status: string | null;
  logo_url: string | null; capa_url: string | null;
};
type Trote = {
  pedido_id: string; relato: string;
  pedidos: { total: number; creditos_debitados: number; cliente_nome: string; cliente_whatsapp: string; endereco: string; lojas: { nome: string } };
};

const cartao = "rounded-2xl border border-neutral-200 bg-white p-4 text-sm shadow-sm";
const botao = "rounded-full border px-4 py-2 font-semibold disabled:opacity-50";

export default function Admin() {
  const [lojas, setLojas] = useState<Loja[]>([]);
  const [trotes, setTrotes] = useState<Trote[]>([]);
  const [resumos, setResumos] = useState<ResumoFundador[]>([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const db = createClient();
    const [l, t] = await Promise.all([
      db.from("lojas").select("*").order("criada_em", { ascending: false }),
      db.from("trotes")
        .select("pedido_id, relato, pedidos(total, creditos_debitados, cliente_nome, cliente_whatsapp, endereco, lojas(nome))")
        .eq("status", "em_analise").order("criado_em"),
    ]);
    if (l.error || t.error) return setErro("Não foi possível carregar os dados.");
    setLojas(l.data as Loja[]);
    setTrotes(t.data as unknown as Trote[]);
    const r = await db.rpc("resumo_fundadores");
    if (r.error) setErro("Não foi possível carregar os avisos de fundadores.");
    else setResumos(r.data as ResumoFundador[]);
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  async function chamar(funcao: string, args: Record<string, unknown>) {
    setOcupado(true);
    const { error } = await createClient().rpc(funcao, args);
    setErro(error ? (error.code === "P0001" ? error.message : "Não foi possível concluir.") : "");
    await carregar();
    setOcupado(false);
  }

  const status = (id: string, novo: string, motivo: string | null = null) =>
    chamar("definir_status_loja", { p_loja: id, p_status: novo, p_motivo: motivo });

  function pausar(id: string) {
    const dias = window.prompt("Pausar por quantos dias? (1 a 180, ou 0 para retomar)");
    if (dias !== null && /^\d+$/.test(dias.trim())) chamar("pausar_assinatura", { p_loja: id, p_dias: Number(dias) });
  }

  function cartaoLoja(l: Loja) {
    const aviso = resumos.find((r) => r.loja_id === l.id && noAviso(r));
    return (
      <article key={l.id} className={cartao}>
        <p className="font-bold">{l.nome}{l.fundador && " ⭐"}</p>
        <p>{l.segmento} · {l.bairro} · WhatsApp {l.whatsapp}</p>
        <p className="text-neutral-500">
          {l.status}{l.status === "ativa" && (l.aberta ? " · aberta" : " · fechada")}
          {l.pausada_ate && ` · pausada até ${l.pausada_ate.split("-").reverse().join("/")}`}
          {l.motivo_status && ` · ${l.motivo_status}`}
        </p>
        {aviso && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-900">Mês 6 - Aviso 30 dias</span>
            <a href={linkWhatsApp(aviso)} target="_blank" rel="noreferrer" className={`${botao} bg-green-700 text-white`}>Enviar Aviso no WhatsApp</a>
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {l.status !== "ativa" && (
            <button disabled={ocupado} onClick={() => status(l.id, "ativa")} className={`${botao} bg-green-700 text-white`}>
              {l.status === "suspensa" ? "Reativar" : "Aprovar"}
            </button>
          )}
          {l.status === "pendente" && (
            <button disabled={ocupado} className={botao} onClick={() => {
              const m = window.prompt("Motivo da reprovação:");
              if (m) status(l.id, "reprovada", m);
            }}>Reprovar</button>
          )}
          {l.status === "ativa" && (
            <>
              <button disabled={ocupado} className={botao} onClick={() => pausar(l.id)}>Pausar</button>
              <button disabled={ocupado} className={`${botao} text-red-700`} onClick={() => {
                const m = window.prompt("Motivo da suspensão:", "Baixa avaliação");
                if (m) status(l.id, "suspensa", m);
              }}>Suspender</button>
            </>
          )}
        </div>
        <Fotos loja={l} />
      </article>
    );
  }

  const grupo = (s: string) => lojas.filter((l) => l.status === s);
  const fundadores = lojas.filter((l) => l.fundador).length;

  return (
    <main className="mx-auto max-w-2xl space-y-3 px-4 py-6">
      <h1 className="text-2xl font-black text-orange-600">Administração OFFFOOD</h1>
      {erro && <p role="alert" className="text-red-700">{erro}</p>}
      <div className={cartao}>
        <p>Lojistas Fundadores em Porto Velho</p>
        <p className="text-3xl font-black">{fundadores} / 450</p>
        <p>{Math.max(450 - fundadores, 0)} vagas restantes (inclui cadastros pendentes)</p>
      </div>

      <h2 className="text-lg font-bold">Aguardando aprovação ({grupo("pendente").length})</h2>
      {grupo("pendente").map(cartaoLoja)}

      <h2 className="text-lg font-bold">Trotes em análise ({trotes.length})</h2>
      {trotes.map((t) => (
        <article key={t.pedido_id} className={cartao}>
          <p className="font-bold">{t.pedidos.lojas.nome} · pedido #{t.pedido_id.slice(0, 8)}</p>
          <p>Relato: {t.relato}</p>
          <p>Cliente: {t.pedidos.cliente_nome} · {t.pedidos.cliente_whatsapp} · {t.pedidos.endereco}</p>
          <p>Total R$ {Number(t.pedidos.total).toFixed(2).replace(".", ",")} · {t.pedidos.creditos_debitados} crédito(s) debitado(s)</p>
          <div className="mt-2 flex gap-2">
            <button disabled={ocupado} className={`${botao} bg-green-700 text-white`} onClick={() => chamar("resolver_trote", { p_pedido: t.pedido_id, p_aprovar: true })}>Aprovar estorno</button>
            <button disabled={ocupado} className={botao} onClick={() => chamar("resolver_trote", { p_pedido: t.pedido_id, p_aprovar: false })}>Rejeitar</button>
          </div>
        </article>
      ))}

      <h2 className="text-lg font-bold">Lojas ativas ({grupo("ativa").length}, {grupo("ativa").filter((l) => l.aberta).length} abertas)</h2>
      {grupo("ativa").map(cartaoLoja)}
      <h2 className="text-lg font-bold">Suspensas e reprovadas</h2>
      {[...grupo("suspensa"), ...grupo("reprovada")].map(cartaoLoja)}
    </main>
  );
}
