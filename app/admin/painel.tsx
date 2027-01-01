"use client";

import { useState } from "react";
import Admin from "./admin";
import Relatorios from "./relatorios";
import Banners from "./banners";
import { LogoCabecalho } from "../logo";

export default function PainelAdmin() {
  const [aba, setAba] = useState("Lojas");
  return (
    <>
      <div className="mt-3 flex justify-center"><LogoCabecalho /></div>
      <nav className="mt-3 flex flex-wrap justify-center gap-2 print:hidden">
        {["Lojas", "Relatórios e Financeiro", "Publicidade e Banners"].map((a) => (
          <button key={a} type="button" aria-pressed={aba === a} onClick={() => setAba(a)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${aba === a ? "bg-marca text-white" : "bg-neutral-100"}`}>
            {a}
          </button>
        ))}
      </nav>
      {aba === "Lojas" && <Admin />}
      {aba === "Relatórios e Financeiro" && <Relatorios />}
      {aba === "Publicidade e Banners" && <Banners />}
    </>
  );
}
