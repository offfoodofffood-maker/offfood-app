"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  pedido: { id: string; endereco: string; status: string; tipo_entrega: string; link_rastreio_externo: string | null; rastreamento_ativo: boolean };
};

const botao = "rounded-full px-4 py-2 text-sm font-semibold";

export default function Entrega({ pedido }: Props) {
  const [link, setLink] = useState(pedido.link_rastreio_externo ?? "");
  const [gps, setGps] = useState("");
  const [msg, setMsg] = useState("");
  const [chamou, setChamou] = useState(false);

  if (pedido.tipo_entrega === "juma") {
    if (!["em_preparo", "saiu_entrega"].includes(pedido.status)) return null;

    function chamarJuma() {
      setChamou(true);
      navigator.clipboard.writeText(`${pedido.endereco}, Porto Velho - RO`).then(
        () => setMsg("Endereço copiado. Cole no site da Juma."),
        () => setMsg("Não foi possível copiar. Copie o endereço do pedido."),
      );
      window.open("https://www.jumaentregas.com.br", "_blank", "noopener,noreferrer");
    }

    async function salvar() {
      const { error } = await createClient().rpc("definir_rastreio_juma", { p_pedido: pedido.id, p_link: link.trim() });
      setMsg(!error ? "Link salvo. O cliente verá quando o pedido sair para entrega." : error.code === "P0001" ? error.message : "Não foi possível salvar.");
    }

    return (
      <div className="mt-3 space-y-2 rounded-xl border border-orange-300 bg-orange-50 p-3">
        {pedido.status === "em_preparo" && (
          <>
            <button type="button" onClick={chamarJuma} className={`${botao} bg-orange-600 text-white`}>Chamar Juma Entregas</button>
            <p className="text-xs text-neutral-600">Toque em &quot;Saiu para entrega&quot; só quando o motoboy coletar o pacote.</p>
          </>
        )}
        {(chamou || pedido.link_rastreio_externo || pedido.status === "saiu_entrega") && (
          <div className="flex gap-2">
            <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Cole o link de rastreio da Juma"
              aria-label="Link de rastreio da Juma" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" />
            <button type="button" onClick={salvar} className={`${botao} border bg-white`}>Salvar</button>
          </div>
        )}
        {msg && <p role="status" className="text-sm">{msg}</p>}
      </div>
    );
  }

  if (pedido.status !== "saiu_entrega") return null;

  async function gerar() {
    const { data, error } = await createClient().rpc("gerar_link_entrega", { p_pedido: pedido.id });
    if (error) return setMsg(error.code === "P0001" ? error.message : "Não foi possível gerar o link.");
    const url = `${window.location.origin}/entrega/${data}`;
    setGps(url);
    navigator.clipboard.writeText(url).then(() => setMsg("Link copiado."), () => setMsg(""));
  }

  return (
    <div className="mt-3 space-y-2">
      <button type="button" onClick={gerar} className={`${botao} bg-green-700 text-white`}>Enviar Link GPS ao Entregador</button>
      {gps && (
        <p className="break-all text-sm">
          {gps}{" "}
          <a className="font-bold underline" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Entrega OFFFOOD: ${gps}`)}`}>
            Enviar pelo WhatsApp
          </a>
        </p>
      )}
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {pedido.rastreamento_ativo && <p className="text-sm font-semibold text-green-800">🏍️ Entregador transmitindo a localização.</p>}
    </div>
  );
}
