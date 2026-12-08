import type { Metadata } from "next";
import "./globals.css";
import { AvisoCookies } from "./aviso-cookies";
import { createConsentLoaderScript, SCRIPT_BLOQUEADO } from "./consentimento-cookies";
import { createGoogleAnalyticsScript } from "./google-analytics";
import { createMetaPixelScript } from "./meta-pixel";
import { createOpenAiAdsPixelScript } from "./openai-ads";

// Fontes: o site usa Arial/Helvetica e a Allura servida de /assets/fonts
// (veja globals.css). As fontes do Google (Geist/Allura via next/font) foram
// removidas porque não eram usadas e geravam 14 pré-carregamentos com erro 404.

const openAiAdsPixelScript = createOpenAiAdsPixelScript();
const googleAnalyticsScript = createGoogleAnalyticsScript();
const metaPixelScript = createMetaPixelScript();
const consentLoaderScript = createConsentLoaderScript();

const SITE_URL = "https://verbovideo.com.br";
const SITE_TITLE = "Vídeo 3D com Mascote para Empresas | VerboVídeo";
const SITE_DESCRIPTION =
  "Produtora de vídeos publicitários em João Pessoa–PB. Vídeos 3D com o mascote da sua empresa, roteiro e locução inclusos, para todo o Brasil e o exterior.";
const SHARE_IMAGE = {
  url: "/og-image.jpg",
  width: 1200,
  height: 630,
  alt: "VerboVídeo: vídeos publicitários em 3D com o mascote da sua empresa",
};

export const metadata: Metadata = {
  // Base dos endereços absolutos (prévia no WhatsApp/Instagram e URL canônica).
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  // Atenção: toda página nova precisa declarar a própria URL canônica em
  // `alternates.canonical`; senão herda esta e o Google a trata como cópia da home.
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: "VerboVídeo",
    type: "website",
    locale: "pt_BR",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [SHARE_IMAGE.url],
  },
  // Prova para o Google Search Console de que o site é da VerboVídeo.
  // Não remover: sem ela o Search Console perde o acesso ao site.
  verification: {
    google: "fawhIsznvCxCzzliaE2ikOfuG5NJoRuJo5NsoiVCzlA",
  },
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      {
        url: "/apple-touch-icon.png",
        type: "image/png",
        sizes: "180x180",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        {/* Medidores bloqueados (type="text/plain") até o visitante aceitar os
            cookies; o script "cookies-consentimento" logo abaixo é quem os liga.
            Ele precisa vir depois deles. Veja consentimento-cookies.js. */}
        <script
          id="google-analytics-measurement"
          {...SCRIPT_BLOQUEADO}
          dangerouslySetInnerHTML={{ __html: googleAnalyticsScript }}
        />
        <script
          id="openai-ads-measurement-pixel"
          {...SCRIPT_BLOQUEADO}
          dangerouslySetInnerHTML={{ __html: openAiAdsPixelScript }}
        />
        <script
          id="meta-pixel-base-code"
          {...SCRIPT_BLOQUEADO}
          dangerouslySetInnerHTML={{ __html: metaPixelScript }}
        />
        <script
          id="cookies-consentimento"
          dangerouslySetInnerHTML={{ __html: consentLoaderScript }}
        />
      </head>
      <body className="antialiased">
        {/* Sem o pixel em <noscript>: sem JavaScript não há como pedir o
            consentimento, então nada é medido. */}
        {children}
        <AvisoCookies />
      </body>
    </html>
  );
}
