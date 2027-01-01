import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import Entrar from "./entrar";
import Cadastro from "./cadastro";
import Painel, { type MinhaLoja } from "./painel";
import Abas from "./abas";

export const dynamic = "force-dynamic";

export default async function Lojista({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let conteudo = <Entrar indicacao={ref} />;
  if (user) {
    const { data: loja, error } = await supabase
      .from("lojas")
      .select("id, nome, segmento, status, aberta, saldo_creditos, fundador, ativada_em, pausada_ate, codigo_indicacao")
      .eq("dono_id", user.id)
      .maybeSingle();
    conteudo = error ? (
      <p className="py-16 text-center">Não foi possível carregar sua loja. Recarregue a página.</p>
    ) : loja ? (
      <Abas lojaId={loja.id}>
        <Painel loja={loja as MinhaLoja} />
      </Abas>
    ) : (
      <Cadastro indicacao={ref ?? (user.user_metadata.ref as string | undefined)} />
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-10">
      <header className="-mx-4 mb-6 rounded-b-3xl bg-orange-600 px-5 py-5 text-white">
        <Link href="/" className="text-sm text-orange-100">← Vitrine</Link>
        <h1 className="text-2xl font-black">Painel do Lojista</h1>
        <p className="text-orange-100">0% de comissão sobre suas vendas</p>
      </header>
      {conteudo}
    </main>
  );
}
