"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dataBR, economia, noAviso, reais, textoAviso, type ResumoFundador } from "@/lib/fundadores";

// Card de economia e aviso de fim do benefício (só para Loja Fundadora aprovada).
export default function Economia({ lojaId }: { lojaId: string }) {
  const [resumo, setResumo] = useState<ResumoFundador>();

  useEffect(() => {
    const supabase = createClient();
    async function buscar() {
      const { data, error } = await supabase.rpc("resumo_fundadores", { p_loja: lojaId });
      if (!error) setResumo((data as ResumoFundador[])[0]);
    }
    buscar();
    const timer = setInterval(buscar, 30000);
    return () => clearInterval(timer);
  }, [lojaId]);

  if (!resumo) return null;
  const ganho = economia(resumo);

  return (
    <div className="mt-3 space-y-3">
      {noAviso(resumo) && (
        <p role="alert" className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          {textoAviso(resumo)}
        </p>
      )}
      <div className="rounded-2xl border border-green-600 bg-green-50 p-4 text-green-900">
        <p className="font-bold">
          Você faturou {reais(Number(resumo.faturamento))} no OffFood{ganho > 0 && ` e economizou ${reais(ganho)} em comissões`}!
        </p>
        <p className="mt-1 text-xs">
          Estimativa sobre pedidos concluídos: comissão média de 25% de outros marketplaces, menos {reais(Number(resumo.custo))} pagos em créditos.
          {new Date(resumo.fim).getTime() > Date.now() && ` Benefício de fundador até ${dataBR(resumo.fim)}.`}
        </p>
      </div>
    </div>
  );
}
