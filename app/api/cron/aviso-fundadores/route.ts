import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/mercadopago";
import { noAviso, textoAviso, type ResumoFundador } from "@/lib/fundadores";

export const dynamic = "force-dynamic";

// Preparada para o disparo automático: hoje apenas LISTA quem deve ser avisado, sem enviar.
// Chamar com o cabeçalho "Authorization: Bearer <CRON_SECRET>".
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  }
  const { data, error } = await supabaseAdmin().rpc("resumo_fundadores");
  if (error) return NextResponse.json({ erro: "Não foi possível consultar." }, { status: 500 });

  const avisos = (data as ResumoFundador[]).filter(noAviso).map((r) => ({
    loja_id: r.loja_id, nome: r.nome, whatsapp: r.whatsapp, mensagem: textoAviso(r),
  }));
  // Futuro: enviar cada aviso pela API do WhatsApp e registrar o envio para não repetir.
  return NextResponse.json({ enviados: 0, avisos });
}
