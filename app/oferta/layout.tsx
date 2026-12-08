import type { Metadata } from "next";

// Página curta para anúncios pagos (Meta Ads). Fica fora do Google para não
// competir com a página inicial; o link é usado direto nos anúncios.
export const metadata: Metadata = {
  title: "Vídeo publicitário com mascote, pronto em até 48 horas | VerboVídeo",
  description:
    "Vídeo publicitário personalizado para sua empresa, com roteiro, locução, mascote e edição. Compre pelo site com Pix ou cartão em até 12x. Atendemos o Brasil e o exterior.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/oferta" },
  openGraph: {
    title: "Vídeo publicitário com mascote, pronto em até 48 horas | VerboVídeo",
    description:
      "Roteiro, locução, mascote e edição feitos para a sua empresa. Compre pelo site com segurança.",
    type: "website",
    locale: "pt_BR",
    images: ["/assets/posters/turismo-excursoes-3d.jpg"],
  },
};

export default function OfertaLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
