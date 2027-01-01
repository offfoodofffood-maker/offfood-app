import Link from "next/link";
import { LogoCompleta } from "../logo";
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

  let temLoja = false;
  let conteudo = <Entrar indicacao={ref} />;
  if (user) {
    const { data: loja, error } = await supabase
      .from("lojas")
      .select("id, nome, segmento, status, aberta, saldo_creditos, fundador, ativada_em, pausada_ate, codigo_indicacao")
      .eq("dono_id", user.id)
      .maybeSingle();
    temLoja = Boolean(loja);
    conteudo = error ? (
      <p className="py-16 text-center">Não foi possível carregar sua loja. Recarregue a página.</p>
    ) : loja ? (
      <Abas loja={loja as MinhaLoja}>
        <Painel loja={loja as MinhaLoja} />
      </Abas>
    ) : (
      <Cadastro indicacao={ref ?? (user.user_metadata.ref as string | undefined)} />
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-28">
      {!temLoja && (
        <header className="-mx-4 mb-6 border-b-4 border-ouro px-5 py-4">
          <Link href="/" className="text-sm text-neutral-500">← Vitrine</Link>
          <div className="mt-2"><LogoCompleta /></div>
          <h1 className="text-center text-xl font-black">Painel do Lojista</h1>
          <p className="text-center text-sm text-neutral-500">0% de comissão sobre suas vendas</p>
        </header>
      )}
      {conteudo}
    </main>
  );
}
