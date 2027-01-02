"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { beneficio, type MinhaLoja } from "./painel";
import Entrega from "./entrega";

type Pedido = {
  id: string; cliente_nome: string; cliente_whatsapp: string; endereco: string; pagamento: string;
  status: string; total: number; criado_em: string; confirmado_em: string | null; pago_em: string | null;
  observacao: string | null;
  tipo_entrega: string; link_rastreio_externo: string | null; rastreamento_ativo: boolean;
  pedido_itens: { nome: string; quantidade: number; opcionais: { nome: string }[]; observacao: string | null }[];
  trotes: { status: string } | { status: string }[] | null;
};

const NOME: Record<string, string> = {
  pendente: "Aguardando Aceitação", confirmado: "Aceito", em_preparo: "Em preparo", saiu_entrega: "Em entrega",
  entregue: "Concluído", cancelado: "Recusado", trote: "Trote",
};
const PROXIMO: Record<string, [string, string]> = {
  confirmado: ["em_preparo", "Iniciar preparo"],
  em_preparo: ["saiu_entrega", "Saiu para entrega"],
  saiu_entrega: ["entregue", "Concluir"],
};
const botao = "rounded-full px-4 py-2 text-sm font-semibold";
const alerta = "block break-words rounded-lg border-2 border-red-600 bg-yellow-200 px-3 py-2 text-base font-bold text-red-800";

export default function Pedidos({ loja, visivel }: { loja: MinhaLoja; visivel: boolean }) {
  const lojaId = loja.id;
  const router = useRouter();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const { data, error } = await createClient()
      .from("pedidos")
      .select("*, pedido_itens(nome, quantidade, opcionais, observacao), trotes(status)")
      .eq("loja_id", lojaId)
      .order("criado_em", { ascending: false })
      .limit(200);
    if (error) return setErro("Não foi possível atualizar os pedidos.");
    // Pedido online (Pix ou cartão) só aparece para a loja depois de pago.
    const lista = (data as unknown as Pedido[]).filter((p) => p.pagamento === "entrega" || p.pago_em);
    setPedidos(lista);
  }, [lojaId]);

  useEffect(() => {
    const supabase = createClient();
    const canal = supabase.channel(`pedidos-${lojaId}`).on(
      "postgres_changes",
      { event: "*", schema: "public", table: "pedidos", filter: `loja_id=eq.${lojaId}` },
      () => carregar(),
    );
    supabase.realtime.setAuth().then(() => canal.subscribe());
    carregar();
    const reserva = setInterval(carregar, 30000);
    return () => {
      clearInterval(reserva);
      supabase.removeChannel(canal);
    };
  }, [lojaId, carregar]);

  // Alerta sonoro a cada 10s enquanto houver pedido novo.
  const [som, setSom] = useState(false);
  const [dispensado, setDispensado] = useState("");
  const audio = useRef<AudioContext | null>(null);
  const novo = pedidos.find((p) => p.status === "pendente");
  const alertar = novo && novo.id !== dispensado ? novo.id : "";

  const tocar = useCallback(() => {
    const ctx = (audio.current ??= new AudioContext());
    ctx.resume().then(() => setSom(true));
    if (ctx.state !== "running") return;
    [0, 0.3].forEach((t) => {
      const o = ctx.createOscillator();
      o.frequency.value = 880;
      o.connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    });
  }, []);

  useEffect(() => {
    // O navegador só libera áudio depois de um toque na página.
    const liberar = () => {
      (audio.current ??= new AudioContext()).resume().then(() => setSom(true));
    };
    window.addEventListener("pointerdown", liberar, { once: true });
    return () => window.removeEventListener("pointerdown", liberar);
  }, []);

  useEffect(() => {
    if (!alertar) return;
    tocar();
    const timer = setInterval(tocar, 10000);
    return () => clearInterval(timer);
  }, [alertar, som, tocar]);

  const dia = (d: string | number) => new Date(d).toLocaleDateString("pt-BR", { timeZone: "America/Porto_Velho" });
  const hoje = dia(Date.now());
  const deHoje = pedidos.filter((p) => dia(p.criado_em) === hoje);
  const faturamento = deHoje.filter((p) => !(["pendente", "cancelado", "trote"].includes(p.status))).reduce((s, p) => s + Number(p.total), 0);
  const reais = (v: number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const ativo = (p: Pedido) => (p.status in PROXIMO || p.status === "pendente" ? 1 : 0);
  const ilimitado = beneficio(loja)?.ilimitado;

  async function chamar(funcao: string, args: Record<string, string>) {
    setOcupado(true);
    setErro("");
    const { error } = await createClient().rpc(funcao, args);
    if (error) setErro(error.code === "P0001" ? error.message : "Não foi possível concluir a ação.");
    await carregar();
    router.refresh(); // atualiza o saldo no Início
    setOcupado(false);
  }

  function recusar(p: Pedido) {
    if (p.pago_em && !window.confirm("Este pedido já foi pago. Se recusar, você precisa devolver o valor pelo app do Mercado Pago. Recusar?")) return;
    chamar("atualizar_status_pedido", { p_pedido: p.id, p_status: "cancelado" });
  }

  function reportar(id: string) {
    const relato = window.prompt("Descreva o que aconteceu. O relato será analisado antes do estorno.");
    if (relato) chamar("reportar_trote_pedido", { p_pedido: id, p_relato: relato });
  }

  return (
    <>
      {alertar && novo && (
        <div role="alert" className="mt-3 rounded-2xl border-2 border-ouro bg-marca p-4 text-white">
          <div className="flex justify-between">
            <strong>🚨 NOVO PEDIDO!</strong>
            <button type="button" aria-label="Fechar alerta" onClick={() => setDispensado(novo.id)}>✕</button>
          </div>
          <p className="text-sm">Pedido #{novo.id.slice(0, 4)} ({reais(novo.total)})</p>
          {(novo.observacao || novo.pedido_itens.some((i) => i.observacao)) && (
            <p className={`${alerta} my-2`}>
              ⚠️ {[novo.observacao, ...novo.pedido_itens.map((i) => i.observacao && `${i.nome}: ${i.observacao}`)].filter(Boolean).join(" | ")}
            </p>
          )}
          {som ? <p className="text-sm">🔊 Alerta sonoro ativo (a cada 10s)</p> : <button type="button" onClick={tocar} className="text-sm underline">Toque para ativar o som</button>}
          {erro && <p className="text-sm font-bold">{erro}</p>}
          <button type="button" disabled={ocupado} onClick={() => chamar("confirmar_pedido", { p_pedido: novo.id })} className="mt-2 rounded-lg bg-white px-4 py-2 text-sm font-bold text-marca">Confirmar Pedido</button>
        </div>
      )}
    <section hidden={!visivel} className="mt-3 space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {[["Pedidos Hoje", deHoje.length], ["Faturamento", reais(faturamento)], ["Créditos Disponíveis", ilimitado ? "Ilimitado" : loja.saldo_creditos]].map(([t, v], n) => (
          <div key={t} className={`rounded-2xl border border-neutral-100 p-3 shadow-sm ${n === 2 ? "col-span-2" : ""}`}>
            <p className="text-xs text-neutral-500">{t}</p>
            <p className="text-xl font-black">{v}</p>
          </div>
        ))}
      </div>
      <h2 className="text-lg font-bold">Pedidos em Preparo</h2>
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      {pedidos.length === 0 && <p className="py-10 text-center">Nenhum pedido ainda.</p>}
      {[...pedidos].sort((a, b) => ativo(b) - ativo(a)).map((p, n, todos) => {
        const trote = [p.trotes].flat()[0];
        const podeReportar =
          !trote && p.pagamento === "entrega" && p.confirmado_em && p.status !== "trote" &&
          Date.now() - new Date(p.confirmado_em).getTime() < 48 * 3600 * 1000;
        const proximo = PROXIMO[p.status];
        return (
          <article key={p.id} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
            {!ativo(p) && (n === 0 || ativo(todos[n - 1]) === 1) && <h2 className="mb-2 text-xs font-bold uppercase text-neutral-500">Histórico</h2>}
            <p className="flex justify-between font-bold">
              <span>#{p.id.slice(0, 4)} • {p.cliente_nome}</span>
              <span>{Number(p.total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
            </p>
            <p className={`text-sm font-semibold ${p.status === "pendente" ? "text-amber-600" : p.status === "entregue" ? "text-green-700" : "text-neutral-500"}`}>
              {NOME[p.status]} · {new Date(p.criado_em).toLocaleString("pt-BR", { timeZone: "America/Porto_Velho" })}
            </p>
            {p.observacao && <p className={`${alerta} my-2`}>⚠️ Observação do pedido: {p.observacao}</p>}
            <ul className="my-2 space-y-2 text-sm">
              {p.pedido_itens.map((i, n) => (
                <li key={n}>
                  {i.quantidade}× {i.nome}
                  {i.opcionais.length > 0 && ` (+ ${i.opcionais.map((o) => o.nome).join(", ")})`}
                  {i.observacao && <strong className={`${alerta} mt-1`}>⚠️ {i.observacao}</strong>}
                </li>
              ))}
            </ul>
            <p className="text-sm">{p.cliente_nome} · {p.endereco}</p>
            {p.pago_em && (
              <p className="text-sm font-semibold text-green-800">
                Pago online ({p.pagamento === "cartao" ? "cartão" : "Pix"}){p.status === "cancelado" ? " · pedido recusado: devolva o valor" : p.status === "pendente" ? " · aceite o pedido (é preciso ter créditos)" : ""}
              </p>
            )}
            <a className="text-sm underline" target="_blank" rel="noreferrer" href={`https://wa.me/55${p.cliente_whatsapp.replace(/^55(?=\d{10,11}$)/, "")}`}>
              WhatsApp do cliente
            </a>
            <Entrega pedido={p} />
            <div className="mt-3 flex flex-wrap gap-2">
              {p.status === "pendente" && (p.pagamento === "entrega" || p.pago_em) && (
                <button disabled={ocupado} onClick={() => chamar("confirmar_pedido", { p_pedido: p.id })} className={`${botao} bg-green-700 text-white`}>Aceitar</button>
              )}
              {p.status === "pendente" && (
                <button disabled={ocupado} onClick={() => recusar(p)} className={`${botao} border`}>Recusar</button>
              )}
              {proximo && (
                <button disabled={ocupado} onClick={() => chamar("atualizar_status_pedido", { p_pedido: p.id, p_status: proximo[0] })} className={`${botao} bg-orange-600 text-white`}>{proximo[1]}</button>
              )}
              {podeReportar && (
                <button disabled={ocupado} onClick={() => reportar(p.id)} className={`${botao} border border-red-600 text-red-700`}>Reportar trote</button>
              )}
              {trote && <span className="text-sm text-neutral-500">Trote: {trote.status.replace("_", " ")}</span>}
            </div>
          </article>
        );
      })}
    </section>
    </>
  );
}
