import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OFFFOOD | Delivery em Porto Velho",
  description: "Peça das lojas de Porto Velho. 0% de comissão para o lojista.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-neutral-50 text-neutral-900">
        {children}
        <footer className="flex justify-center gap-4 px-4 py-6 text-sm text-neutral-500">
          <a href="/termos" className="underline">Termos de Uso</a>
          <a href="/privacidade" className="underline">Privacidade (LGPD)</a>
        </footer>
      </body>
    </html>
  );
}
