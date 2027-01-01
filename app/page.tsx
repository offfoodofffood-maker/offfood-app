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
    supabase.from("vitrine_lojas_ativas").select("id, nome, segmento, bairro").order("nome"),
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
    <main className="mx-auto max-w-3xl px-4 pb-10">
      <header className="-mx-4 rounded-b-3xl bg-orange-600 px-5 py-6 text-white">
        <h1 className="text-3xl font-black tracking-tight">OFFFOOD</h1>
        <p className="text-orange-100">Delivery local em Porto Velho - RO</p>
        <a href="/lojista" className="text-sm underline">Sou lojista</a>
      </header>
      {lojas === null ? (
        <p className="py-16 text-center">Não foi possível carregar as lojas. Tente novamente em instantes.</p>
      ) : (
        <Vitrine lojas={lojas.length ? lojas : DEMO} demo={lojas.length === 0} />
      )}
    </main>
  );
}
