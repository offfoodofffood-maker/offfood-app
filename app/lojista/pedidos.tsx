"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Pedido = {
  id: string; cliente_nome: string; cliente_whatsapp: string; endereco: string; pagamento: string;
  status: string; total: number; criado_em: string; confirmado_em: string | null; pago_em: string | null;
  pedido_itens: { nome: string; quantidade: number; opcionais: { nome: string }[]; observacao: string | null }[];
  trotes: { status: string } | { status: string }[] | null;
};

const NOME: Record<string, string> = {
  pendente: "Novo", confirmado: "Aceito", em_preparo: "Em preparo", saiu_entrega: "Saiu para entrega",
  entregue: "Concluído", cancelado: "Recusado", trote: "Trote",
};
const PROXIMO: Record<string, [string, string]> = {
  confirmado: ["em_preparo", "Iniciar preparo"],
  em_preparo: ["saiu_entrega", "Saiu para entrega"],
  saiu_entrega: ["entregue", "Concluir"],
};
const botao = "rounded-full px-4 py-2 text-sm font-semibold";

export default function Pedidos({ lojaId, aoContar }: { lojaId: string; aoContar: (n: number) => void }) {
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
      .limit(50);
    if (error) return setErro("Não foi possível atualizar os pedidos.");
    // Pedido online (Pix ou cartão) só aparece para a loja depois de pago.
    const lista = (data as unknown as Pedido[]).filter((p) => p.pagamento === "entrega" || p.pago_em);
    setPedidos(lista);
    aoContar(lista.filter((p) => p.status === "pendente").length);
  }, [lojaId, aoContar]);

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
    <section className="space-y-3">
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      {pedidos.length === 0 && <p className="py-10 text-center">Nenhum pedido ainda.</p>}
      {pedidos.map((p) => {
        const trote = [p.trotes].flat()[0];
        const podeReportar =
          !trote && p.pagamento === "entrega" && p.confirmado_em && p.status !== "trote" &&
          Date.now() - new Date(p.confirmado_em).getTime() < 48 * 3600 * 1000;
        const proximo = PROXIMO[p.status];
        return (
          <article key={p.id} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
            <p className="flex justify-between font-bold">
              <span>#{p.id.slice(0, 8)} · {NOME[p.status]}</span>
              <span>{Number(p.total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
            </p>
            <p className="text-sm text-neutral-500">
              {new Date(p.criado_em).toLocaleString("pt-BR", { timeZone: "America/Porto_Velho" })}
            </p>
            <ul className="my-2 text-sm">
              {p.pedido_itens.map((i, n) => (
                <li key={n}>
                  {i.observacao && <em className="block">Obs.: {i.observacao}</em>}
                  {i.quantidade}× {i.nome}
                  {i.opcionais.length > 0 && ` (+ ${i.opcionais.map((o) => o.nome).join(", ")})`}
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
  );
}
