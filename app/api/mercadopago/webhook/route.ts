import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { configurado, mp, supabaseAdmin } from "@/lib/mercadopago";

function assinaturaValida(request: Request, dataId: string) {
  const partes = Object.fromEntries(
    (request.headers.get("x-signature") ?? "").split(",").map((p) => p.trim().split("=")),
  );
  if (!partes.ts || !partes.v1) return false;
  const requestId = request.headers.get("x-request-id");
  const manifesto = `id:${dataId.toLowerCase()};${requestId ? `request-id:${requestId};` : ""}ts:${partes.ts};`;
  const esperado = Buffer.from(createHmac("sha256", process.env.MERCADOPAGO_WEBHOOK_SECRET!).update(manifesto).digest("hex"));
  const recebido = Buffer.from(String(partes.v1));
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}

// Respostas 5xx fazem o Mercado Pago reenviar a notificação.
export async function POST(request: Request) {
  if (!configurado()) return new NextResponse(null, { status: 503 });
  const url = new URL(request.url);
  const id = url.searchParams.get("data.id");
  if (!id || !assinaturaValida(request, id)) return new NextResponse(null, { status: 401 });
  if (url.searchParams.get("type") !== "payment" || !/^\d+$/.test(id)) return new NextResponse(null, { status: 200 });

  // O status vem sempre da API, nunca do corpo da notificação.
  const resposta = await mp(`/v1/payments/${id}`);
  if (resposta.status === 404) return new NextResponse(null, { status: 200 });
  if (!resposta.ok) return new NextResponse(null, { status: 502 });
  const pagamento = await resposta.json();
  if (pagamento.status !== "approved") return new NextResponse(null, { status: 200 });

  const admin = supabaseAdmin();
  const { data: compra, error: erroBusca } = await admin
    .from("compras_creditos")
    .select("id, loja_id, quantidade, valor")
    .eq("id", pagamento.external_reference)
    .maybeSingle();
  if (erroBusca) return new NextResponse(null, { status: 500 });
  if (!compra || Number(pagamento.transaction_amount) < Number(compra.valor)) return new NextResponse(null, { status: 200 });

  const { error } = await admin.rpc("adicionar_creditos", {
    p_loja: compra.loja_id,
    p_qtd: compra.quantidade,
    p_referencia: `mp:${id}`,
  });
  // 23505 = pagamento já creditado (referência única).
  if (error && error.code !== "23505") return new NextResponse(null, { status: 500 });

  const { error: erroStatus } = await admin.from("compras_creditos").update({ status: "paga" }).eq("id", compra.id);
  return new NextResponse(null, { status: erroStatus ? 500 : 200 });
}
