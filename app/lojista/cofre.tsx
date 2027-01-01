"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Indicacao = { nome: string; status: string; resgatada_em: string | null };
const mes = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Porto_Velho", month: "2-digit", year: "numeric" });

export default function Cofre({ lojaId }: { lojaId: string }) {
  const router = useRouter();
  const [lista, setLista] = useState<Indicacao[]>([]);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    const { data, error } = await createClient().rpc("listar_indicacoes", { p_loja: lojaId });
    if (error) return setMsg("Não foi possível carregar as indicações.");
    setLista(data as Indicacao[]);
  }, [lojaId]);

  useEffect(() => { carregar(); }, [carregar]);

  const disponiveis = lista.filter((i) => !i.resgatada_em && i.status === "ativa").length;
  const noMes = lista.filter((i) => i.resgatada_em && mes(new Date(i.resgatada_em)) === mes(new Date())).length;

  async function resgatar() {
    setOcupado(true);
    const { data, error } = await createClient().rpc("resgatar_cofre_indicacoes", { p_loja: lojaId });
    setMsg(error ? "Não foi possível resgatar." : `${data} crédito(s) resgatado(s).`);
    await carregar();
    router.refresh();
    setOcupado(false);
  }

  return (
    <section className="space-y-3">
      <div className="rounded-2xl border border-neutral-200 bg-white p-4">
        <p className="text-sm text-neutral-500">Indicações prontas para resgate</p>
        <p className="text-4xl font-black text-orange-600">{disponiveis}</p>
        <p className="text-sm">Resgates neste mês: {noMes} de 30</p>
        <button type="button" onClick={resgatar} disabled={ocupado || !disponiveis || noMes >= 30}
          className="mt-3 w-full rounded-full bg-green-700 py-3 font-bold text-white disabled:opacity-50">
          Resgatar créditos
        </button>
        {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
      </div>
      {lista.length === 0 && <p className="py-6 text-center">Você ainda não indicou nenhuma loja. Copie seu link na aba Início.</p>}
      <ul className="space-y-2">
        {lista.map((i, n) => (
          <li key={n} className="flex justify-between rounded-xl border border-neutral-200 bg-white p-3 text-sm">
            <span>{i.nome}</span>
            <span>{i.resgatada_em ? "Resgatada" : i.status === "ativa" ? "Disponível" : i.status === "pendente" ? "Aguardando aprovação" : i.status === "reprovada" ? "Reprovada" : "Suspensa"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
