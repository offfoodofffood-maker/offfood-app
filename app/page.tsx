import { createClient } from "@/lib/supabase/server";
import Vitrine, { type Loja } from "./vitrine";

export const dynamic = "force-dynamic";

const DEMO: Loja[] = [
  ["Sabor do Madeira", "Restaurantes", "Centro", "Tambaqui assado"],
  ["Burger Exemplo", "Lanchonetes", "Embratel", "X-salada"],
  ["Pizza Exemplo", "Pizzarias", "Nova Porto Velho", "Pizza calabresa"],
  ["Açaí Exemplo", "Açaí e Sorvetes", "Olaria", "Açaí 500 ml"],
  ["Mercado Exemplo", "Mercados", "Caiari", "Arroz"],
  ["Farmácia Exemplo", "Farmácias", "São Cristóvão", "Protetor solar"],
].map(([nome, segmento, bairro, produto], i) => ({
  id: `demo-${i}`, nome, segmento, bairro, produtos: [produto],
}));

async function carregarLojas(): Promise<Loja[] | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
  const supabase = await createClient();
  const [lojas, produtos] = await Promise.all([
    supabase.from("vitrine_lojas_ativas").select("id, nome, segmento, bairro, taxa_entrega, tempo_estimado_min, logo_url, balcao_completo").order("nome"),
    supabase.from("produtos").select("loja_id, nome").eq("ativo", true),
  ]);
  if (lojas.error) return null;
  return (lojas.data ?? []).map((l) => ({
    ...(l as Omit<Loja, "produtos">),
    produtos: (produtos.data ?? []).filter((p) => p.loja_id === l.id).map((p) => p.nome as string),
  }));
}

export default async function Home() {
  const lojas = await carregarLojas();

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24">
      <Vitrine lojas={lojas === null ? [] : lojas.length ? lojas : DEMO} demo={lojas?.length === 0} erro={lojas === null} />
    </main>
  );
}
