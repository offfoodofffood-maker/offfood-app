"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import ContaCliente, { useCliente } from "../conta-cliente";

type Pedido = {
  id: string; status: string; pagamento: string; total: number; criado_em: string; pago: boolean; loja: string;
  itens: { nome: string; quantidade: number }[] | null;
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

  // Atualiza o status a cada 5 segundos.
  useEffect(() => {
    if (!logado) return;
    async function buscar() {
      const { data, error } = await createClient().rpc("meus_pedidos");
      setErro(error ? "Não foi possível atualizar os pedidos." : "");
      if (!error) setPedidos(data as Pedido[]);
    }
    buscar();
    const timer = setInterval(buscar, 5000);
    return () => clearInterval(timer);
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
        </article>
      ))}
      {ultimo && (
        <Link href={`/pedido/${ultimo}`} className="block text-center text-sm underline">Ver último pagamento online feito neste aparelho</Link>
      )}
      {logado && <button type="button" onClick={sair} className="w-full text-sm underline">Sair</button>}
    </main>
  );
}
