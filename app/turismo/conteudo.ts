// Textos da página /turismo. Tudo aqui vem do que o site já afirma (prazo,
// formatos, preços, o que enviar) ou do próprio portfólio de turismo: nada de
// números inventados, depoimentos ou promessa de resultado.

import {
  COMBO_MINIMO,
  formatarReais,
  PARCELAS_MAXIMAS,
  PARCELAS_SEM_JUROS,
  pacotesPagamento,
} from "../../lib/pagamento-catalogo";

const SITE_URL = "https://verbovideo.com.br";

export const preco30 = formatarReais(pacotesPagamento["profissional-30"].precoUnitario);
export const preco60 = formatarReais(pacotesPagamento["profissional-60"].precoUnitario);
export const precoCombo = formatarReais(pacotesPagamento["combo-4"].precoUnitario);

export const mensagemTurismo =
  "Olá, equipe da VerboVídeo! Tenho uma empresa de turismo e quero um vídeo com mascote.";

/** Tipos de vídeo que já aparecem no portfólio de turismo. */
export const ideias = [
  {
    titulo: "Excursões e pacotes",
    texto: "Roteiro da viagem, datas e o que está incluso, apresentados pelo mascote da agência.",
  },
  {
    titulo: "Destinos no Brasil e no exterior",
    texto: "Lençóis Maranhenses, Amazônia, Chile: o destino como protagonista do vídeo.",
  },
  {
    titulo: "Passeios e experiências",
    texto: "Catamarã, parque temático, safári: a experiência mostrada antes de o cliente comprar.",
  },
  {
    titulo: "Hospedagem e lazer",
    texto: "Resorts e pousadas com a estrutura e o clima do lugar em destaque.",
  },
  {
    titulo: "Transfer e transporte turístico",
    texto: "Conforto, segurança e trajetos explicados de um jeito simples e simpático.",
  },
  {
    titulo: "Apresentação da agência",
    texto: "Quem vocês são, o que vendem e como falar com a equipe, num vídeo só.",
  },
] as const;

export const beneficios = [
  {
    titulo: "Sua agência com um rosto",
    texto: "O mascote vira o personagem da marca e pode aparecer em todos os vídeos, deixando a agência fácil de reconhecer.",
  },
  {
    titulo: "No formato de cada rede",
    texto: "Vertical para Reels, Stories, TikTok e status do WhatsApp; horizontal ou quadrado para YouTube e feed. Mesmo preço.",
  },
  {
    titulo: "Feito com o seu material",
    texto: "Você pode enviar fotos e vídeos dos destinos e passeios para usarmos no vídeo, junto com o mascote em 3D.",
  },
] as const;

export const etapas = [
  {
    titulo: "Escolha o vídeo",
    texto: `De 30 ou 60 segundos, ou o combo a partir de ${COMBO_MINIMO} vídeos. Pague pelo site ou chame no WhatsApp.`,
  },
  {
    titulo: "Envie as informações",
    texto: "Logomarca, destinos, pacotes, contatos e as fotos e vídeos que quiser usar.",
  },
  {
    titulo: "Aprove roteiro e mascote",
    texto: "Você vê e aprova antes da produção completa.",
  },
  {
    titulo: "Receba pronto para divulgar",
    texto: "Vídeo com locução, trilha e edição, com até 5 ajustes.",
  },
] as const;

export const pagamentoResumo = `Pix ou cartão em até ${PARCELAS_MAXIMAS}x, com até ${PARCELAS_SEM_JUROS}x sem juros.`;

export const precos = [
  {
    titulo: "Vídeo de 30 segundos",
    preco: preco30,
    detalhe: "1 mascote personalizado",
  },
  {
    titulo: "Vídeo de 60 segundos",
    preco: preco60,
    detalhe: "1 mascote personalizado",
  },
  {
    titulo: `Combo a partir de ${COMBO_MINIMO} vídeos`,
    preco: `${precoCombo} por vídeo`,
    detalhe: "Vídeos de 30 s. Dá para fazer um vídeo para cada destino ou pacote da temporada.",
  },
] as const;

export function perguntasTurismo(prazo: string) {
  return [
    {
      question: "Vocês já fizeram vídeos para turismo?",
      answer:
        "Sim. Já entregamos centenas de vídeos para empresas de todos os segmentos, incluindo agências de viagem, excursões, passeios, transfers e destinos no Brasil e no exterior. Os vídeos desta página são só uma amostra.",
    },
    {
      question: "Preciso já ter um mascote?",
      answer:
        "Não. Cada vídeo inclui um mascote personalizado criado para a sua empresa. Se você já tiver um, é só enviar a imagem.",
    },
    {
      question: "Posso usar fotos e vídeos dos meus destinos?",
      answer:
        "Sim. Junto com a logomarca e as informações dos pacotes, você envia as fotos e os vídeos que deseja utilizar.",
    },
    {
      question: "O vídeo serve para Reels e status do WhatsApp?",
      answer:
        "Sim. O formato vertical (9:16) é feito para Reels, Stories, TikTok e status. Também fazemos horizontal (16:9) e quadrado (1:1), pelo mesmo preço.",
    },
    {
      question: "Qual é o prazo?",
      answer: `A entrega acontece em até ${prazo} após a confirmação do pagamento, o recebimento das informações e a aprovação do roteiro.`,
    },
    {
      question: "Quanto custa?",
      answer: `O vídeo de 30 segundos sai por ${preco30} e o de 60 segundos, por ${preco60}. No combo de ${COMBO_MINIMO} ou mais vídeos de 30 segundos, cada um sai por ${precoCombo}. ${pagamentoResumo}`,
    },
  ];
}

/** Dados estruturados (schema.org) da página: o serviço e as perguntas. */
export function dadosEstruturadosTurismo(perguntas: ReturnType<typeof perguntasTurismo>) {
  const paginaUrl = `${SITE_URL}/turismo`;
  const json = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${paginaUrl}#servico`,
        name: "Vídeo publicitário com mascote 3D para turismo",
        serviceType: "Produção de vídeo publicitário",
        url: paginaUrl,
        provider: {
          "@type": "ProfessionalService",
          "@id": `${SITE_URL}/#empresa`,
          name: "VerboVídeo",
          url: `${SITE_URL}/`,
        },
        areaServed: { "@type": "Country", name: "Brasil" },
        audience: {
          "@type": "BusinessAudience",
          name: "Agências de viagem, excursões, passeios e transporte turístico",
        },
        offers: Object.values(pacotesPagamento).map((pacote) => ({
          "@type": "Offer",
          name: pacote.titulo,
          price: pacote.precoUnitario.toFixed(2),
          priceCurrency: "BRL",
          url: `${SITE_URL}/#formatos`,
        })),
      },
      {
        "@type": "FAQPage",
        "@id": `${paginaUrl}#perguntas`,
        mainEntity: perguntas.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Turismo", item: paginaUrl },
        ],
      },
    ],
  };
  return JSON.stringify(json).replace(/</g, "\\u003c");
}
