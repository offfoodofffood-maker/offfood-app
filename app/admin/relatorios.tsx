"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Loja = {
  nome: string; segmento: string; fundador: boolean; saldo: number; comprados: number; pago: number;
  bonus: number; consumidos: number; estornados: number; pedidos: number; aceitos: number; gmv: number;
};
type Recarga = { data: string; loja: string; quantidade: number; valor: number; status: string };

const PERIODOS = [["hoje", "Hoje"], ["7d", "7 dias"], ["30d", "30 dias"], ["mes", "Mês atual"], ["tudo", "Tudo"]];
const reais = (v: number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataHora = (d: string) => new Date(d).toLocaleString("pt-BR", { timeZone: "America/Porto_Velho" });
const botao = "rounded-full border px-4 py-2 text-sm font-semibold disabled:opacity-50";
const limpar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// CSV para Excel em português: ";", vírgula decimal e BOM. Textos não viram fórmula.
function baixar(nome: string, linhas: (string | number)[][]) {
  const celula = (v: string | number) => {
    const t = typeof v === "number" ? String(v).replace(".", ",") : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return `"${t.replace(/"/g, '""')}"`;
  };
  const url = URL.createObjectURL(new Blob(["\uFEFF" + linhas.map((l) => l.map(celula).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  Object.assign(document.createElement("a"), { href: url, download: `offfood-${nome}.csv` }).click();
  URL.revokeObjectURL(url);
}

function Tabela({ titulos, linhas }: { titulos: string[]; linhas: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 print:overflow-visible">
      <table className="w-full text-left text-sm print:text-[9px]">
        <thead className="bg-neutral-100">
          <tr>{titulos.map((t) => <th key={t} className="px-2 py-2">{t}</th>)}</tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i} className="border-t border-neutral-100">{l.map((c, j) => <td key={j} className="px-2 py-2">{c}</td>)}</tr>
          ))}
          {linhas.length === 0 && <tr><td colSpan={titulos.length} className="p-4 text-center">Nenhum registro.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default function Relatorios() {
  const [periodo, setPeriodo] = useState("30d");
  const [dados, setDados] = useState<{ lojas: Loja[]; recargas: Recarga[] }>();
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    setDados(undefined);
    setErro("");
    createClient().rpc("admin_relatorio", { p_periodo: periodo }).then(({ data, error }) => {
      if (!ativo) return;
      if (error) setErro("Não foi possível carregar o relatório.");
      else setDados(data);
    });
    return () => { ativo = false; };
  }, [periodo]);

  const lojas = (dados?.lojas ?? []).filter((l) => limpar(`${l.nome} ${l.segmento}`).includes(limpar(busca)));
  const soma = (k: keyof Loja) => (dados?.lojas ?? []).reduce((s, l) => s + Number(l[k]), 0);
  const nomePeriodo = PERIODOS.find(([v]) => v === periodo)![1];

  const cabecalhoLojas = ["Empresa", "Segmento", "Tipo", "Comprados", "Pago", "Bônus", "Consumidos", "Estornados", "Saldo atual", "Pedidos"];
  const linhaLoja = (l: Loja, dinheiro: (v: number) => string | number) =>
    [l.nome, l.segmento, l.fundador ? "Fundador" : "Normal", l.comprados, dinheiro(Number(l.pago)), l.bonus, l.consumidos, l.estornados, l.saldo, l.pedidos];
  const cabecalhoRecargas = ["Data e hora", "Loja", "Créditos", "Valor", "Status"];
  const linhaRecarga = (r: Recarga, dinheiro: (v: number) => string | number) =>
    [dataHora(r.data), r.loja, r.quantidade, dinheiro(Number(r.valor)), r.status === "paga" ? "Paga" : "Pendente"];

  return (
    <section className="mx-auto max-w-5xl space-y-4 px-4 py-4 print:max-w-none print:px-0">
      <style>{"@media print { @page { size: A4 landscape; margin: 10mm } }"}</style>
      <div>
        <h1 className="text-2xl font-black text-marca">Relatórios e Financeiro</h1>
        <p className="hidden text-sm print:block">OFFFOOD · Relatório gerencial · Período: {nomePeriodo} · Emitido em {dataHora(new Date().toISOString())}</p>
      </div>
      <div className="flex flex-wrap gap-2 print:hidden">
        {PERIODOS.map(([v, t]) => (
          <button key={v} type="button" aria-pressed={periodo === v} onClick={() => setPeriodo(v)} className={`${botao} ${periodo === v ? "bg-marca text-white" : ""}`}>{t}</button>
        ))}
      </div>
      {erro && <p role="alert" className="text-red-700">{erro}</p>}
      {!dados && !erro && <p>Carregando...</p>}
      {dados && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 print:grid-cols-3">
            {[
              ["Créditos comprados", soma("comprados")],
              ["Receita bruta", reais(soma("pago"))],
              ["Créditos consumidos", soma("consumidos")],
              ["Estornados por trote", soma("estornados")],
              ["Volume (GMV, com entrega)", reais(soma("gmv"))],
              ["Pedidos aceitos", soma("aceitos")],
            ].map(([t, v]) => (
              <div key={t} className="rounded-2xl border border-neutral-200 border-t-4 border-t-ouro p-3">
                <p className="text-xs text-neutral-500">{t}</p>
                <p className="text-2xl font-black">{v}</p>
              </div>
            ))}
          </div>

          <h2 className="text-lg font-bold">Extrato por empresa</h2>
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por loja ou segmento" aria-label="Buscar por loja ou segmento" className="w-full rounded-full bg-neutral-100 px-4 py-2 print:hidden" />
          <Tabela titulos={cabecalhoLojas} linhas={lojas.map((l) => linhaLoja(l, reais))} />

          <h2 className="text-lg font-bold">Recargas recentes</h2>
          <Tabela titulos={cabecalhoRecargas} linhas={dados.recargas.slice(0, 50).map((r) => linhaRecarga(r, reais))} />

          <div className="flex flex-wrap gap-2 print:hidden">
            <button type="button" className={botao} onClick={() => baixar(`lojas-${periodo}`, [cabecalhoLojas, ...lojas.map((l) => linhaLoja(l, (v) => v))])}>Exportar Excel / CSV (lojas)</button>
            <button type="button" className={botao} onClick={() => baixar(`recargas-${periodo}`, [cabecalhoRecargas, ...dados.recargas.map((r) => linhaRecarga(r, (v) => v))])}>Exportar Excel / CSV (recargas)</button>
            <button type="button" className={`${botao} bg-marca text-white`} onClick={() => window.print()}>Imprimir / Salvar PDF</button>
          </div>
        </>
      )}
    </section>
  );
}
