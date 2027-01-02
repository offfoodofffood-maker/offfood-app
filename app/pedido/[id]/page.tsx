"use client";

// Retorno do cliente após o pagamento com cartão no Mercado Pago.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { RastreioPorId } from "../../rastreio";

export default function Pedido() {
  const { id } = useParams<{ id: string }>();
  const [situacao, setSituacao] = useState<{ pago: boolean; status: string }>();

  useEffect(() => {
    if (situacao?.pago) return;
    async function consultar() {
      try {
        const r = await fetch(`/api/pedidos/pix?pedido=${id}`, { cache: "no-store" });
        if (r.ok) setSituacao(await r.json());
      } catch {
        // tenta de novo no próximo ciclo
      }
    }
    consultar();
    const timer = setInterval(consultar, 5000);
    return () => clearInterval(timer);
  }, [id, situacao?.pago]);

  const texto = !situacao?.pago
    ? "Aguardando a confirmação do pagamento. Se ele foi recusado, volte à loja e faça o pedido novamente."
    : situacao.status === "pendente"
      ? "Pagamento recebido! Aguarde a loja aceitar."
      : situacao.status === "cancelado"
        ? "O pedido foi recusado. Fale com a loja para receber o valor de volta."
        : "Pagamento recebido e pedido confirmado!";

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-16 text-center">
      <h1 className="text-2xl font-black">Pedido {id.slice(0, 8)}</h1>
      <p role="status">{texto}</p>
      <RastreioPorId id={id} />
      <Link href="/" className="inline-block rounded-full bg-orange-600 px-6 py-3 font-bold text-white">Voltar às lojas</Link>
    </main>
  );
}
