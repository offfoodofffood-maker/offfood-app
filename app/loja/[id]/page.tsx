import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Cardapio, { type Produto } from "./cardapio";

export const dynamic = "force-dynamic";

export default async function PaginaLoja({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: loja } = await supabase
    .from("vitrine_lojas_ativas")
    .select("id, nome, segmento, bairro, taxa_entrega, tempo_estimado_min, pix_online, entregador_proprio")
    .eq("id", id)
    .maybeSingle();
  if (!loja) notFound();

  const { data: produtos, error } = await supabase
    .from("produtos")
    .select("id, nome, descricao, preco, opcionais(id, nome, preco)")
    .eq("loja_id", id)
    .eq("ativo", true)
    .eq("opcionais.ativo", true)
    .order("nome");

  return (
    <main className="mx-auto max-w-2xl px-4 pb-10">
      <header className="-mx-4">
        <div className="h-28 border-b-4 border-ouro bg-marca px-4 pt-3">
          <Link href="/" className="rounded-full bg-white px-3 py-1 text-sm font-semibold">← Lojas</Link>
        </div>
        <div className="px-4">
          <span className="-mt-10 grid size-20 place-items-center rounded-2xl border-4 border-white bg-neutral-100 text-3xl font-black text-marca">
            {loja.nome.charAt(0).toUpperCase()}
          </span>
          <h1 className="mt-2 text-2xl font-black">{loja.nome}</h1>
          <p className="text-sm text-neutral-500">{[loja.segmento, loja.bairro].filter(Boolean).join(" · ")}</p>
          <p className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
            <span className="rounded-full bg-beneficio px-2 py-1">Aberto</span>
            {loja.tempo_estimado_min && <span className="rounded-full bg-neutral-100 px-2 py-1">{loja.tempo_estimado_min} min</span>}
            <span className={`rounded-full px-2 py-1 ${Number(loja.taxa_entrega) > 0 ? "bg-neutral-100" : "bg-beneficio"}`}>
              {Number(loja.taxa_entrega) > 0
                ? `Entrega ${Number(loja.taxa_entrega).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
                : "Entrega Grátis"}
            </span>
          </p>
        </div>
      </header>
      {error ? (
        <p className="py-16 text-center">Não foi possível carregar o cardápio. Tente novamente.</p>
      ) : (
        <Cardapio
          lojaId={id}
          taxa={Number(loja.taxa_entrega)}
          tempo={loja.tempo_estimado_min}
          pixOnline={loja.pix_online}
          entregadorProprio={loja.entregador_proprio}
          produtos={(produtos ?? []) as unknown as Produto[]}
        />
      )}
    </main>
  );
}
