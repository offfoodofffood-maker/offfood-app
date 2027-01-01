"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Banner = { id: string; titulo: string; subtitulo: string | null; imagem_url: string | null; link_destino: string | null; cor_fundo: string };

const PADRAO: Banner = {
  id: "padrao", titulo: "DELIVERY LOCAL DE PORTO VELHO", subtitulo: "Lojas sem comissão sobre as vendas",
  imagem_url: null, link_destino: null, cor_fundo: "#EA1D2C",
};
const caixa = "relative flex h-32 w-full items-center overflow-hidden rounded-2xl p-4 text-white";

export default function Carrossel() {
  const [banners, setBanners] = useState<Banner[]>([PADRAO]);
  const [n, setN] = useState(0);
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    createClient().from("banners_publicidade")
      .select("id, titulo, subtitulo, imagem_url, link_destino, cor_fundo")
      .eq("ativo", true).order("ordem")
      .then(({ data }) => data?.length && setBanners(data));
  }, []);

  useEffect(() => {
    if (pausado || banners.length < 2) return;
    const timer = setInterval(() => setN((v) => (v + 1) % banners.length), 5000);
    return () => clearInterval(timer);
  }, [pausado, banners.length, n]);

  const b = banners[n % banners.length];
  const clicar = () => {
    createClient().rpc("registrar_clique_banner", { p_id: b.id }).then(() => {});
  };
  const conteudo = (
    <>
      {b.imagem_url && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={b.imagem_url} alt="" className="absolute inset-0 size-full object-cover" />
          <span className="absolute inset-0 bg-black/40" />
        </>
      )}
      <span className="relative">
        <span className="block text-xl font-black leading-tight">{b.titulo}</span>
        {b.subtitulo && <span className="block text-sm">{b.subtitulo}</span>}
      </span>
    </>
  );
  const props = { className: caixa, style: { backgroundColor: b.cor_fundo }, onClick: clicar };

  return (
    <section aria-label="Destaques" className="my-3" onMouseEnter={() => setPausado(true)} onMouseLeave={() => setPausado(false)}>
      {!b.link_destino ? (
        <div className={caixa} style={props.style}>{conteudo}</div>
      ) : b.link_destino.startsWith("/") ? (
        <Link href={b.link_destino} {...props}>{conteudo}</Link>
      ) : (
        <a href={b.link_destino} target="_blank" rel="noopener noreferrer sponsored" {...props}>{conteudo}</a>
      )}
      {banners.length > 1 && (
        <div className="mt-2 flex justify-center gap-2">
          {banners.map((x, i) => (
            <button key={x.id} type="button" aria-label={`Banner ${i + 1}`} aria-current={i === n % banners.length}
              onClick={() => setN(i)} className={`h-2 rounded-full ${i === n % banners.length ? "w-5 bg-marca" : "w-2 bg-neutral-300"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
