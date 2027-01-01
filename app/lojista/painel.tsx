"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export type MinhaLoja = {
  id: string;
  nome: string;
  segmento: string;
  status: "pendente" | "ativa" | "suspensa" | "reprovada";
  aberta: boolean;
  saldo_creditos: number;
  fundador: boolean;
  ativada_em: string | null;
  pausada_ate: string | null;
  codigo_indicacao: string;
};

const STATUS = { pendente: "Aguardando aprovação", ativa: "Aprovada", suspensa: "Suspensa", reprovada: "Cadastro reprovado" };
const cartao = "rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm";

function somarMeses(data: string, meses: number) {
  const d = new Date(data);
  d.setUTCMonth(d.getUTCMonth() + meses);
  return d;
}

export function beneficio(loja: MinhaLoja) {
  if (!loja.fundador) return null;
  if (!loja.ativada_em) return { ilimitado: false, texto: "Seus benefícios começam quando a loja for aprovada." };
  const agora = new Date();
  const dia = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Porto_Velho" });
  const dois = somarMeses(loja.ativada_em, 2);
  const seis = somarMeses(loja.ativada_em, 6);
  if (agora < dois) return { ilimitado: true, texto: `Créditos ilimitados até ${dia(dois)}.` };
  if (agora < seis) return { ilimitado: false, texto: `Créditos em dobro nas compras até ${dia(seis)}.` };
  return { ilimitado: false, texto: "Período de benefícios encerrado." };
}

export default function Painel({ loja }: { loja: MinhaLoja }) {
  const router = useRouter();
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState("");
  const fundador = beneficio(loja);

  async function alternar() {
    setSalvando(true);
    setMsg("");
    const { error } = await createClient().from("lojas").update({ aberta: !loja.aberta }).eq("id", loja.id);
    if (error) setMsg("Não foi possível alterar. Tente novamente.");
    else router.refresh();
    setSalvando(false);
  }

  async function copiarLink() {
    const link = `${window.location.origin}/lojista?ref=${loja.codigo_indicacao}`;
    try {
      await navigator.clipboard.writeText(link);
      setMsg("Link de indicação copiado.");
    } catch {
      setMsg(link);
    }
  }

  async function sair() {
    await createClient().auth.signOut();
    router.refresh();
  }

  const pendencias = [
    loja.status !== "ativa" && "a loja precisa estar aprovada",
    !loja.aberta && "a loja precisa estar aberta",
    loja.saldo_creditos < 1 && !fundador?.ilimitado && "é preciso ter créditos",
    loja.pausada_ate && new Date(`${loja.pausada_ate}T23:59:59-04:00`) >= new Date() && "a assinatura está pausada",
  ].filter(Boolean);

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-xl font-bold">{loja.nome}</h2>
        <p className="text-sm text-neutral-500">{loja.segmento} · {STATUS[loja.status]}</p>
      </div>

      <section className={cartao}>
        <p className="text-sm text-neutral-500">Saldo de créditos pré-pagos</p>
        <p className="text-4xl font-black text-orange-600">{fundador?.ilimitado ? "Ilimitado" : loja.saldo_creditos}</p>
        {fundador?.ilimitado && <p className="text-sm">Saldo guardado: {loja.saldo_creditos}</p>}
        <p className="text-sm text-neutral-500">1 crédito (R$ 2,00) a cada R$ 20 do pedido, no máximo 5.</p>
      </section>

      {fundador && (
        <p className="rounded-2xl bg-orange-100 p-4 text-sm text-orange-900">
          <strong>Lojista Fundador.</strong> {fundador.texto}
        </p>
      )}

      <button
        type="button"
        onClick={alternar}
        disabled={salvando}
        aria-pressed={loja.aberta}
        className={`w-full rounded-full py-4 font-bold text-white disabled:opacity-60 ${loja.aberta ? "bg-red-600" : "bg-green-700"}`}
      >
        {loja.aberta ? "Fechar loja" : "Abrir loja"}
      </button>
      <p className="text-center text-sm text-neutral-600">
        {pendencias.length ? `Fora da vitrine: ${pendencias.join("; ")}.` : "Sua loja está visível na vitrine."}
      </p>

      <button type="button" onClick={copiarLink} className="w-full rounded-full border border-orange-600 py-3 font-semibold text-orange-700">
        Copiar meu link de indicação
      </button>
      {msg && <p role="status" className="break-all text-center text-sm">{msg}</p>}
      <button type="button" onClick={sair} className="w-full text-sm underline">Sair</button>
    </div>
  );
}
