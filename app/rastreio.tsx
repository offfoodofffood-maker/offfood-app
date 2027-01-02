"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type DadosRastreio = {
  status?: string; link?: string | null; ativo?: boolean; lat?: number | null; lng?: number | null; endereco?: string;
};

// Leaflet vem de CDN (versão fixa), sem nova dependência no projeto.
const LEAFLET = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet";
let carregando: Promise<any> | null = null;

function carregarLeaflet() {
  return (carregando ??= new Promise((ok, falha) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = `${LEAFLET}.css`;
    const js = document.createElement("script");
    js.src = `${LEAFLET}.js`;
    js.onload = () => ok((window as any).L);
    js.onerror = () => {
      carregando = null;
      js.remove();
      falha(new Error("leaflet"));
    };
    document.head.append(css, js);
  }));
}

// Busca o destino uma única vez por endereço (regra de uso do Nominatim).
const destinos = new Map<string, Promise<[number, number] | null>>();

function localizar(endereco: string) {
  let busca = destinos.get(endereco);
  if (!busca) {
    const q = `${endereco.split(" - ")[0]}, Porto Velho, Rondônia, Brasil`;
    busca = fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => (d[0] ? ([Number(d[0].lat), Number(d[0].lon)] as [number, number]) : null))
      .catch(() => null);
    destinos.set(endereco, busca);
  }
  return busca;
}

function Mapa({ lat, lng, endereco }: { lat: number; lng: number; endereco?: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<any>(null);
  const moto = useRef<any>(null);
  const posicao = useRef<[number, number]>([lat, lng]);
  posicao.current = [lat, lng];
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let vivo = true;
    carregarLeaflet().then(async (L) => {
      if (!vivo || !caixa.current) return;
      const icone = (emoji: string) => L.divIcon({ html: emoji, className: "text-3xl", iconSize: [32, 32], iconAnchor: [16, 16] });
      const m = L.map(caixa.current).setView(posicao.current, 15);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
      mapa.current = m;
      moto.current = L.marker(posicao.current, { icon: icone("🏍️"), title: "Entregador" }).addTo(m);
      const destino = endereco ? await localizar(endereco) : null;
      if (!vivo || !destino) return;
      L.marker(destino, { icon: icone("🏠"), title: "Seu endereço (aproximado)" }).addTo(m);
      m.fitBounds([posicao.current, destino], { padding: [40, 40], maxZoom: 16 });
    }).catch(() => setErro(true));
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = moto.current = null;
    };
  }, [endereco]);

  useEffect(() => {
    moto.current?.setLatLng([lat, lng]);
    mapa.current?.panInside([lat, lng], { padding: [40, 40] });
  }, [lat, lng]);

  if (erro) return <p className="text-sm text-red-700">Não foi possível carregar o mapa.</p>;
  return <div ref={caixa} className="relative z-0 h-64 w-full overflow-hidden rounded-xl" />;
}

export default function Rastreio({ status, link, ativo, lat, lng, endereco }: DadosRastreio) {
  return (
    <>
      {/* O link só aparece depois que o pedido realmente saiu. */}
      {status === "saiu_entrega" && link && (
        <div className="mt-2 rounded-2xl border-2 border-orange-500 bg-orange-50 p-3 text-center">
          <p className="mb-2 font-bold">🏍️ Entrega pela Juma Entregas</p>
          <a href={link} target="_blank" rel="noopener noreferrer" className="inline-block rounded-full bg-orange-600 px-5 py-3 text-sm font-bold text-white">
            Acompanhar Entrega Juma em Tempo Real
          </a>
        </div>
      )}
      {ativo && lat != null && lng != null && (
        <div className="mt-2 space-y-1">
          <p className="text-sm font-bold">🏍️ Entregador a caminho</p>
          <Mapa lat={lat} lng={lng} endereco={endereco} />
          <p className="text-xs text-neutral-500">Destino aproximado. Se a moto parar, o entregador pode ter fechado a página do GPS.</p>
        </div>
      )}
    </>
  );
}

// Para quem pagou online sem conta: consulta pelo código do pedido.
export function RastreioPorId({ id }: { id: string }) {
  const [dados, setDados] = useState<DadosRastreio | null>(null);
  useEffect(() => {
    async function buscar() {
      const { data, error } = await createClient().rpc("rastreio_pedido", { p_id: id });
      if (!error) setDados(data as DadosRastreio | null);
    }
    buscar();
    const timer = setInterval(buscar, 5000);
    return () => clearInterval(timer);
  }, [id]);
  return dados ? <Rastreio {...dados} /> : null;
}
