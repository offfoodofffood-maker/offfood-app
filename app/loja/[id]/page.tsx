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
      <header className="-mx-4 rounded-b-3xl bg-orange-600 px-5 py-5 text-white">
        <Link href="/" className="text-sm text-orange-100">← Voltar às lojas</Link>
        <h1 className="text-2xl font-black">{loja.nome}</h1>
        <p className="text-orange-100">{[loja.segmento, loja.bairro].filter(Boolean).join(" · ")}</p>
        <p className="text-sm text-orange-100">
          {Number(loja.taxa_entrega) > 0
            ? `Entrega ${Number(loja.taxa_entrega).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
            : "Entrega grátis"}
          {loja.tempo_estimado_min ? ` · cerca de ${loja.tempo_estimado_min} min` : ""}
        </p>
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
