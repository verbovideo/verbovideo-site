import type { Metadata } from "next";
import { formatarReais, pacotesPagamento } from "../../lib/pagamento-catalogo";

const TITULO = "Vídeo com Mascote 3D para Agências de Turismo | VerboVídeo";
const DESCRICAO = `Vídeos publicitários em 3D com o mascote da sua agência de viagens, excursões ou passeios. Roteiro, locução e edição inclusos, a partir de ${formatarReais(
  pacotesPagamento["combo-4"].precoUnitario,
)} por vídeo no combo.`;

// Página do segmento de turismo, feita para aparecer no Google em buscas como
// "vídeo para agência de turismo". Diferente da /oferta, ela é indexada.
export const metadata: Metadata = {
  title: TITULO,
  description: DESCRICAO,
  alternates: { canonical: "/turismo" },
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    url: "/turismo",
    siteName: "VerboVídeo",
    type: "website",
    locale: "pt_BR",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "VerboVídeo: vídeos 3D com o mascote da sua empresa",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO,
    description: DESCRICAO,
    images: ["/og-image.jpg"],
  },
};

export default function TurismoLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
