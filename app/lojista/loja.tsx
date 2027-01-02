"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import ContaMercadoPago from "./conta-mp";
import EnviarImagem from "../enviar-imagem";

const cartao = "space-y-3 rounded-2xl border border-neutral-200 bg-white p-4";
const campo = "w-full rounded-xl border border-neutral-200 px-3 py-2";

export default function Loja({ lojaId }: { lojaId: string }) {
  const router = useRouter();
  const [entrega, setEntrega] = useState<{ taxa_entrega: number; tempo_estimado_min: number | null; entregador_proprio: boolean; logo_url: string | null; capa_url: string | null; preco_balcao: boolean }>();
  const [pix, setPix] = useState<{ compra: string; codigo: string; imagem: string }>();
  const [msgEntrega, setMsgEntrega] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    createClient().from("lojas").select("taxa_entrega, tempo_estimado_min, entregador_proprio, logo_url, capa_url, preco_balcao").eq("id", lojaId).single()
      .then(({ data }) => data && setEntrega(data));
  }, [lojaId]);

  // Acompanha a confirmação do Pix.
  useEffect(() => {
    if (!pix) return;
    const timer = setInterval(async () => {
      const { data } = await createClient().from("compras_creditos").select("status").eq("id", pix.compra).single();
      if (data?.status !== "paga") return;
      setPix(undefined);
      setMsg("Pagamento confirmado. Créditos adicionados.");
      router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [pix, router]);

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await createClient().from("lojas").update({
      taxa_entrega: Number(f.get("taxa")),
      tempo_estimado_min: Number(f.get("tempo")) || null,
      entregador_proprio: f.get("entregador") === "proprio",
    }).eq("id", lojaId);
    setMsgEntrega(error ? "Não foi possível salvar." : "Entrega atualizada.");
  }

  const [msgFoto, setMsgFoto] = useState("");
  // A foto é salva na loja assim que o envio termina.
  async function salvarFoto(coluna: "logo_url" | "capa_url", url: string) {
    const { error } = await createClient().from("lojas").update({ [coluna]: url }).eq("id", lojaId);
    setMsgFoto(error ? "Não foi possível salvar a foto." : "Foto da loja atualizada.");
  }

  const [msgBalcao, setMsgBalcao] = useState("");
  async function salvarBalcao(preco_balcao: boolean) {
    const { error } = await createClient().from("lojas").update({ preco_balcao }).eq("id", lojaId);
    if (!error) setEntrega((e) => e && { ...e, preco_balcao });
    setMsgBalcao(error ? "Não foi possível salvar." : "Compromisso de preço atualizado.");
  }

  async function comprar(quantidade: number) {
    setOcupado(true);
    setMsg("");
    try {
      const r = await fetch("/api/mercadopago/creditos", { method: "POST", body: JSON.stringify({ quantidade }) });
      const d = await r.json();
      if (r.ok) setPix(d);
      else setMsg(d.erro);
    } catch {
      setMsg("Não foi possível gerar o Pix.");
    }
    setOcupado(false);
  }

  return (
    <section className="space-y-3">
      {entrega && (
        <div className={cartao}>
          <h2 className="font-bold">Fotos da loja</h2>
          <EnviarImagem rotulo="Enviar logotipo" inicial={entrega.logo_url} aoEnviar={(u) => salvarFoto("logo_url", u)} />
          <EnviarImagem rotulo="Enviar capa da loja" inicial={entrega.capa_url} aoEnviar={(u) => salvarFoto("capa_url", u)} />
          {msgFoto && <p role="status" className="text-sm">{msgFoto}</p>}
        </div>
      )}
      {entrega && (
        <form onSubmit={salvar} className={cartao}>
          <h2 className="font-bold">Entrega</h2>
          <label className="block text-sm">Taxa em R$ (0 = grátis)
            <input name="taxa" type="number" min="0" max="200" step="0.01" required defaultValue={entrega.taxa_entrega} className={campo} />
          </label>
          <label className="block text-sm">Tempo estimado em minutos
            <input name="tempo" type="number" min="5" max="240" defaultValue={entrega.tempo_estimado_min ?? ""} className={campo} />
          </label>
          <fieldset className="space-y-2 text-sm">
            <legend className="font-semibold">Quem faz a entrega?</legend>
            <label className="flex gap-2">
              <input type="radio" name="entregador" value="proprio" defaultChecked={entrega.entregador_proprio} className="size-5 shrink-0 accent-orange-600" />
              Tenho entregador próprio (aceitar pagamento na entrega: dinheiro/maquininha)
            </label>
            <label className="flex gap-2">
              <input type="radio" name="entregador" value="terceirizado" defaultChecked={!entrega.entregador_proprio} className="size-5 shrink-0 accent-orange-600" />
              Uso entregador terceirizado (apenas pagamento online antecipado)
            </label>
            <p className="text-neutral-500">Com entregador terceirizado, conecte o Mercado Pago abaixo. Sem a conexão, os clientes não conseguem fazer pedidos.</p>
          </fieldset>
          <button className="w-full rounded-full bg-orange-600 py-2 font-bold text-white">Salvar entrega</button>
          {msgEntrega && <p role="status" className="text-sm">{msgEntrega}</p>}
        </form>
      )}

      {entrega && (
        <div className={cartao}>
          <h2 className="font-bold">Preço de Balcão</h2>
          <label className="flex gap-2 text-sm">
            <input type="checkbox" checked={entrega.preco_balcao} onChange={(e) => salvarBalcao(e.target.checked)} className="size-5 shrink-0 accent-green-600" />
            Manter Preço de Balcão (exibir selo verde &apos;Preço Original da Loja — Sem Taxa de App&apos;)
          </label>
          <p className="text-sm text-neutral-500">Marque somente se os preços daqui forem iguais aos do cardápio físico. O selo da loja na vitrine exige todos os produtos ativos marcados.</p>
          {msgBalcao && <p role="status" className="text-sm">{msgBalcao}</p>}
        </div>
      )}

      <ContaMercadoPago />

      <div className={cartao}>
        <h2 className="font-bold">Comprar créditos</h2>
        <div className="grid grid-cols-2 gap-2">
          {[10, 25, 50, 100].map((q) => (
            <button key={q} type="button" disabled={ocupado} onClick={() => comprar(q)} className="rounded-xl border border-orange-600 py-3 font-semibold disabled:opacity-50">
              {q} créditos<br /><span className="text-sm">R$ {q * 2},00</span>
            </button>
          ))}
        </div>
        {pix && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`data:image/png;base64,${pix.imagem}`} alt="QR Code Pix" className="mx-auto w-56" />
            <textarea readOnly value={pix.codigo} aria-label="Pix copia e cola" rows={3} className={`${campo} break-all text-xs`} />
            <button type="button" onClick={() => navigator.clipboard.writeText(pix.codigo).then(() => setMsg("Código Pix copiado."))} className="w-full rounded-full bg-green-700 py-2 font-bold text-white">
              Copiar código Pix
            </button>
          </>
        )}
        {msg && <p role="status" className="text-sm">{msg}</p>}
      </div>
    </section>
  );
}
