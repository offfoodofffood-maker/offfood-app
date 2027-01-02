// Regras de economia e aviso das Lojas Fundadoras (usadas no painel, no admin e no cron).
export const COMISSAO_MERCADO = 0.25;

export type ResumoFundador = {
  loja_id: string; nome: string; whatsapp: string; fim: string; faturamento: number; custo: number;
};

export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const dataBR = (d: string) => new Date(d).toLocaleDateString("pt-BR", { timeZone: "America/Porto_Velho" });

export const economia = (r: ResumoFundador) => Number(r.faturamento) * COMISSAO_MERCADO - Number(r.custo);

// Verdadeiro nos últimos 30 dias do benefício.
export function noAviso(r: ResumoFundador) {
  const falta = new Date(r.fim).getTime() - Date.now();
  return falta > 0 && falta <= 30 * 24 * 3600 * 1000;
}

export function textoAviso(r: ResumoFundador) {
  const ganho = economia(r) > 0 ? ` e economizou ${reais(economia(r))}` : "";
  return `Seu ciclo de 6 meses como Loja Fundadora encerra no dia ${dataBR(r.fim)}. A partir do próximo ciclo, sua assinatura será de R$ 29,90/mês e seus créditos voltam ao padrão normal. Até aqui, você faturou ${reais(Number(r.faturamento))}${ganho} usando o OffFood!`;
}

export function linkWhatsApp(r: ResumoFundador) {
  const numero = r.whatsapp.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  return `https://wa.me/55${numero}?text=${encodeURIComponent(`Olá, ${r.nome}! ${textoAviso(r)}`)}`;
}
