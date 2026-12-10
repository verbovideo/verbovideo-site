// Dados estruturados (schema.org, JSON-LD) da página inicial: ajudam o Google a
// entender quem é a VerboVídeo, o que vende e as perguntas frequentes.
// Os preços e as perguntas vêm das mesmas fontes que o site mostra, então
// ficam sempre iguais ao que o visitante vê.

import { pacotesPagamento } from "../lib/pagamento-catalogo";
import { facebookUrl, faqs, instagramUrl, whatsappNumber } from "./vitrine";

const SITE_URL = "https://verbovideo.com.br";

function telefoneInternacional(numero: string) {
  // "5583993325369" -> "+55 83 99332-5369"
  const pais = numero.slice(0, 2);
  const ddd = numero.slice(2, 4);
  const resto = numero.slice(4);
  return `+${pais} ${ddd} ${resto.slice(0, resto.length - 4)}-${resto.slice(-4)}`;
}

export function criarDadosEstruturados() {
  const empresaId = `${SITE_URL}/#empresa`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfessionalService",
        "@id": empresaId,
        name: "VerboVídeo",
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/assets/verbovideo-logo-oficial.png`,
        image: `${SITE_URL}/og-image.jpg`,
        description:
          "Produtora de vídeos publicitários em 3D com o mascote da empresa cliente: roteiro, locução, animação e edição, com produção 100% online.",
        telephone: telefoneInternacional(whatsappNumber),
        email: "verbovideo7@gmail.com",
        address: {
          "@type": "PostalAddress",
          addressLocality: "João Pessoa",
          addressRegion: "PB",
          addressCountry: "BR",
        },
        // Atende a cidade e região de forma especial (busca local) e o Brasil todo.
        areaServed: [
          { "@type": "City", name: "João Pessoa" },
          { "@type": "State", name: "Paraíba" },
          { "@type": "Country", name: "Brasil" },
        ],
        founder: { "@type": "Person", name: "Carla Gonçalves" },
        sameAs: [instagramUrl, facebookUrl],
        makesOffer: Object.entries(pacotesPagamento).map(([id, pacote]) => ({
          "@type": "Offer",
          name: pacote.titulo,
          description: pacote.combo
            ? `${pacote.descricao}. Preço por vídeo, a partir de 4 vídeos.`
            : pacote.descricao,
          price: pacote.precoUnitario.toFixed(2),
          priceCurrency: "BRL",
          url: `${SITE_URL}/${id.startsWith("animado-") ? "#video-animado" : "#formatos"}`,
          itemOffered: { "@type": "Service", name: pacote.titulo },
        })),
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#site`,
        url: `${SITE_URL}/`,
        name: "VerboVídeo",
        inLanguage: "pt-BR",
        publisher: { "@id": empresaId },
      },
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#perguntas`,
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer },
        })),
      },
    ],
  };
}

/** JSON pronto para <script type="application/ld+json">, sem permitir "</script>". */
export function dadosEstruturadosJson() {
  return JSON.stringify(criarDadosEstruturados()).replace(/</g, "\\u003c");
}
