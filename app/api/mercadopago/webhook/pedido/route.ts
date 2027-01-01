import { NextResponse } from "next/server";
import { conciliarPedido } from "@/lib/mercadopago-loja";

// O conteúdo da notificação não é confiável: o pagamento é consultado na API do
// Mercado Pago com o token da loja e conferido (pedido e valor) antes de confirmar.
// Respostas 5xx fazem o Mercado Pago reenviar.
export async function POST(request: Request) {
  const url = new URL(request.url);
  const pedido = url.searchParams.get("pedido") ?? "";
  const pagamento = url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "";
  const tipo = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "payment";
  if (tipo !== "payment" || !/^[0-9a-f-]{36}$/i.test(pedido) || !/^\d+$/.test(pagamento)) return new NextResponse(null, { status: 200 });
  try {
    await conciliarPedido(pedido, pagamento);
    return new NextResponse(null, { status: 200 });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
