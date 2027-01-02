"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import ContaCliente, { useCliente } from "../conta-cliente";
import Rastreio, { RastreioPorId } from "../rastreio";

type Pedido = {
  id: string; status: string; pagamento: string; total: number; criado_em: string; pago: boolean; loja: string;
  itens: { nome: string; quantidade: number }[] | null;
  endereco: string; link: string | null; ativo: boolean; lat: number | null; lng: number | null;
};

const STATUS: Record<string, string> = {
  pendente: "Aguardando a loja aceitar", confirmado: "Pedido aceito", em_preparo: "Em preparo",
  saiu_entrega: "Saiu para entrega", entregue: "Concluído", cancelado: "Cancelado", trote: "Marcado como trote",
};

export default function Pedidos() {
  const { cliente, logado, recarregar } = useCliente();
  const [pedidos, setPedidos] = useState<Pedido[]>();
  const [ultimo, setUltimo] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => { setUltimo(localStorage.getItem("offfood-pedido") ?? ""); }, []);

  // Realtime avisa na hora; a consulta a cada 5 segundos fica de reserva.
  useEffect(() => {
    if (!logado) return;
    const supabase = createClient();
    async function buscar() {
      const { data, error } = await supabase.rpc("meus_pedidos");
      setErro(error ? "Não foi possível atualizar os pedidos." : "");
      if (!error) setPedidos(data as Pedido[]);
    }
    const canal = supabase.channel("meus-pedidos").on("postgres_changes", { event: "UPDATE", schema: "public", table: "pedidos" }, () => buscar());
    supabase.realtime.setAuth().then(() => canal.subscribe());
    buscar();
    const timer = setInterval(buscar, 5000);
    return () => {
      clearInterval(timer);
      supabase.removeChannel(canal);
    };
  }, [logado]);

  async function sair() {
    await createClient().auth.signOut();
    setPedidos(undefined);
    await recarregar();
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-6">
      <Link href="/" className="text-sm text-neutral-500">← Vitrine</Link>
      <h1 className="text-2xl font-black text-marca">Meus pedidos</h1>
      {cliente === undefined && <p>Carregando...</p>}
      {cliente === null && <ContaCliente logado={logado} aoEntrar={recarregar} />}
      {cliente?.bloqueado && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          Pagamento na entrega bloqueado por trote confirmado. Pix e cartão online continuam disponíveis nas lojas que oferecem.
        </p>
      )}
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
      {pedidos?.length === 0 && <p className="text-sm">Você ainda não tem pedidos nesta conta.</p>}
      {pedidos?.map((p) => (
        <article key={p.id} className="rounded-2xl border border-neutral-200 p-4 text-sm">
          <p className="font-bold">{p.loja} · #{p.id.slice(0, 8)}</p>
          <p className="font-semibold text-marca">
            {p.pagamento !== "entrega" && !p.pago && p.status === "pendente" ? "Aguardando pagamento" : (STATUS[p.status] ?? p.status)}
          </p>
          <p>{p.itens?.map((i) => `${i.quantidade}x ${i.nome}`).join(", ")}</p>
          <p className="text-neutral-500">
            {Number(p.total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} ·{" "}
            {new Date(p.criado_em).toLocaleString("pt-BR", { timeZone: "America/Porto_Velho", dateStyle: "short", timeStyle: "short" })}
          </p>
          {["confirmado", "em_preparo", "saiu_entrega"].includes(p.status) && (
            <Rastreio status={p.status} link={p.link} ativo={p.ativo} lat={p.lat} lng={p.lng} endereco={p.endereco} />
          )}
        </article>
      ))}
      {ultimo && !pedidos?.some((p) => p.id === ultimo) && <RastreioPorId id={ultimo} />}
      {ultimo && (
        <Link href={`/pedido/${ultimo}`} className="block text-center text-sm underline">Ver último pagamento online feito neste aparelho</Link>
      )}
      {logado && <button type="button" onClick={sair} className="w-full text-sm underline">Sair</button>}
    </main>
  );
}
