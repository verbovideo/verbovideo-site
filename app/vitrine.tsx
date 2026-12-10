"use client";

// Peças da vitrine usadas na página inicial e na página de anúncios (/oferta):
// portfólio, pacotes, formulário de pagamento, seção de preços e player do vídeo.

import { useEffect, useState } from "react";
import {
  COMBO_MAXIMO,
  COMBO_MINIMO,
  FORMATO_PADRAO,
  formatarReais,
  formatosDeVideo,
  mascararWhatsApp,
  type FormatoId,
  PARCELAS_MAXIMAS,
  PARCELAS_SEM_JUROS,
  pacotesPagamento,
  type PacoteId,
} from "../lib/pagamento-catalogo";
import { trackMetaPixelInitiateCheckout } from "./meta-pixel";

export const instagramUrl = "https://www.instagram.com/verbovideo/";
export const facebookUrl = "https://www.facebook.com/profile.php?id=61579936280863";
export const whatsappNumber = "5583993325369";

// Prazo de entrega exibido no site (contado depois do pagamento, das informações e do roteiro aprovado).
export const PRAZO_DE_ENTREGA = "48 horas";

// O portfólio do site é só uma amostra: são centenas de projetos entregues,
// para empresas de todos os segmentos (estes são apenas exemplos).
export const segmentosAtendidos = [
  "Educação",
  "Gastronomia",
  "Construção civil",
  "Saúde e estética",
  "Comércio e varejo",
  "Turismo",
  "Imobiliárias",
  "Controle de pragas",
  "Serviços em geral",
];

// Preços citados nas respostas: vêm do catálogo de pagamento, então ficam
// sempre iguais aos do checkout.
const preco30 = formatarReais(pacotesPagamento["profissional-30"].precoUnitario);
const preco60 = formatarReais(pacotesPagamento["profissional-60"].precoUnitario);
const precoCombo = formatarReais(pacotesPagamento["combo-4"].precoUnitario);

export const faqs = [
  {
    question: "Quanto custa um vídeo com mascote para a minha empresa?",
    answer: `O vídeo de 30 segundos com mascote personalizado sai por ${preco30}, e o de 60 segundos, por ${preco60}. No combo de ${COMBO_MINIMO} ou mais vídeos de 30 segundos, cada um sai por ${precoCombo}. Roteiro, locução e edição estão inclusos, e dá para pagar no Pix ou no cartão em até ${PARCELAS_MAXIMAS}x.`,
  },
  {
    question: "O que preciso enviar para começar?",
    answer:
      "Logomarca, WhatsApp, Instagram, principais serviços, objetivo do vídeo e os materiais que deseja utilizar, como fotos e vídeos.",
  },
  {
    question: "O mascote está incluso?",
    answer:
      "Sim. Cada vídeo inclui um mascote personalizado, inclusive no combo. Consulte nossa equipe para incluir personagens adicionais.",
  },
  {
    question: "Qual é o prazo de produção?",
    answer: `A entrega acontece em até ${PRAZO_DE_ENTREGA} após a confirmação do pagamento, o recebimento das informações e a aprovação do roteiro.`,
  },
  {
    question: "Posso escolher vídeo vertical ou horizontal?",
    answer:
      "Sim, pelo mesmo preço. Na hora do pagamento você escolhe: vertical (9:16) para Reels, Stories, TikTok e status; horizontal (16:9) para YouTube, site e TV; ou quadrado (1:1) para o feed. Se ainda não souber, escolha “a combinar” e definimos juntos.",
  },
  {
    question: "Vocês atendem o meu segmento?",
    answer:
      "Sim. Já são centenas de projetos entregues para empresas de todos os segmentos: educação, gastronomia, construção civil, saúde, comércio, turismo, serviços e muito mais. Os vídeos do site são só uma amostra.",
  },
  {
    question: "Como funciona o pagamento?",
    answer:
      "Pelo site, você paga o valor total com segurança pelo Mercado Pago: no Pix ou no cartão em até 12 vezes, sendo até 3 vezes sem juros. Depois do pagamento, é só enviar as informações do vídeo pelo WhatsApp.",
  },
  {
    question: "Vocês atendem clientes fora do Brasil?",
    answer:
      "Sim. Atendemos clientes no Brasil e no exterior, com produção 100% online. Se você está fora do Brasil, fale com a gente pelo WhatsApp para combinar a melhor forma de pagamento.",
  },
  {
    question: "Posso pedir alterações?",
    answer:
      "Sim. São até 5 ajustes por vídeo, mantendo o roteiro e os personagens já aprovados.",
  },
];

export const portfolio = [
  {
    title: "Excursões que começam no vídeo",
    category: "Turismo",
    style: "Animação 3D cinematográfica",
    duration: "30s",
    video: "/assets/videos/turismo-excursoes-3d.mp4",
    poster: "/assets/posters/turismo-excursoes-3d.jpg",
  },
  {
    title: "Experiências que despertam desejo",
    category: "Turismo",
    style: "Campanha para agência de viagens",
    duration: "55s",
    video: "/assets/videos/turismo-agencia.mp4",
    poster: "/assets/posters/turismo-agencia.jpg",
  },
  {
    title: "Histórias que atravessam o tempo",
    category: "Cinematográfico",
    style: "Storytelling emocional",
    duration: "40s",
    video: "/assets/videos/narrativa-cinematografica.mp4",
    poster: "/assets/posters/narrativa-cinematografica.jpg",
  },
  {
    title: "Emoção em linguagem de cinema",
    category: "Cinematográfico",
    style: "Realismo cinematográfico",
    duration: "15s",
    video: "/assets/videos/video-emocional.mp4",
    poster: "/assets/posters/video-emocional.jpg",
  },
  {
    title: "Turismo com atmosfera de cinema",
    category: "Turismo",
    style: "Experiência em catamarã",
    duration: "58s",
    video: "/assets/videos/turismo-catamara.mp4",
    poster: "/assets/posters/turismo-catamara.jpg",
  },
  {
    title: "Destino internacional em movimento",
    category: "Turismo",
    style: "Campanha de viagem ao Chile",
    duration: "57s",
    video: "/assets/videos/turismo-chile.mp4",
    poster: "/assets/posters/turismo-chile.jpg",
  },
  {
    title: "Experiências inesquecíveis",
    category: "Turismo",
    style: "Parque temático em 3D",
    duration: "35s",
    video: "/assets/videos/turismo-parque-tematico.mp4",
    poster: "/assets/posters/turismo-parque-tematico.jpg",
  },
  {
    title: "Resorts que viram desejo",
    category: "Turismo",
    style: "Campanha de lazer e hospedagem",
    duration: "73s",
    video: "/assets/videos/turismo-resort.mp4",
    poster: "/assets/posters/turismo-resort.jpg",
  },
  {
    title: "Prevenção com impacto visual",
    category: "Controle de pragas",
    style: "Serviço residencial",
    duration: "68s",
    video: "/assets/videos/controle-pragas-residencial.mp4",
    poster: "/assets/posters/controle-pragas-residencial.jpg",
  },
  {
    title: "Barata de esgoto: alerta que informa",
    category: "Vídeo animado",
    style: "Fotos animadas com textos • Controle de pragas",
    duration: "1min57",
    video: "/assets/videos/animado-localiza-barata.mp4",
    poster: "/assets/posters/animado-localiza-barata.jpg",
  },
  {
    title: "Mobilidade com personalidade",
    category: "Outros segmentos",
    style: "Mascote e transformação 3D",
    duration: "47s",
    video: "/assets/videos/mobilidade-aplicativo.mp4",
    poster: "/assets/posters/mobilidade-aplicativo.jpg",
  },
  {
    title: "Construção civil com autoridade",
    category: "Construção civil",
    style: "Mascote empresarial em 3D",
    duration: "36s",
    video: "/assets/videos/construcao-civil.mp4",
    poster: "/assets/posters/construcao-civil.jpg",
  },
  {
    title: "Controle de pragas profissional",
    category: "Controle de pragas",
    style: "Campanha de dedetização",
    duration: "44s",
    video: "/assets/videos/dedetizacao-profissional.mp4",
    poster: "/assets/posters/dedetizacao-profissional.jpg",
  },
  {
    title: "Higienização que gera confiança",
    category: "Outros segmentos",
    style: "Limpeza de reservatórios",
    duration: "26s",
    video: "/assets/videos/higienizacao-reservatorios.mp4",
    poster: "/assets/posters/higienizacao-reservatorios.jpg",
  },
  {
    title: "Cuidado animal que conquista",
    category: "Outros segmentos",
    style: "Pet shop e estética animal em 3D",
    duration: "39s",
    video: "/assets/videos/petshop-estetica-animal.mp4",
    poster: "/assets/posters/petshop-estetica-animal.jpg",
  },
  {
    title: "Momentos que ficam para sempre",
    category: "Cinematográfico",
    style: "Produção cinematográfica de casamento",
    duration: "35s",
    video: "/assets/videos/cinematografico-casamento.mp4",
    poster: "/assets/posters/cinematografico-casamento.jpg",
  },
  {
    title: "Uma viagem cheia de experiências",
    category: "Turismo",
    style: "Campanha para excursão nacional",
    duration: "37s",
    video: "/assets/videos/turismo-rainha-da-paz.mp4",
    poster: "/assets/posters/turismo-rainha-da-paz.jpg",
  },
  {
    title: "LP Turismo",
    category: "Turismo",
    style: "Campanha para agência de turismo",
    duration: "40s",
    video: "/assets/videos/turismo-lp.mp4",
    poster: "/assets/posters/turismo-lp.jpg",
  },
  {
    title: "JRV Turismo",
    category: "Turismo",
    style: "Vídeo institucional para transporte turístico",
    duration: "40s",
    video: "/assets/videos/turismo-jrv.mp4",
    poster: "/assets/posters/turismo-jrv.jpg",
  },
  {
    title: "Unlock Learning Center",
    category: "Educação",
    style: "Mascote educacional em 3D",
    duration: "62s",
    video: "/assets/videos/educacao-unlock.mp4",
    poster: "/assets/posters/educacao-unlock.jpg",
  },
  {
    title: "SNS Viagens e Turismo",
    category: "Turismo",
    style: "Campanha para agência de viagens",
    duration: "50s",
    video: "/assets/videos/turismo-sns.mp4",
    poster: "/assets/posters/turismo-sns.jpg",
  },
  {
    title: "ChrisTur Viagens e Turismo",
    category: "Turismo",
    style: "Campanha turística em 3D",
    duration: "63s",
    video: "/assets/videos/turismo-christur.mp4",
    poster: "/assets/posters/turismo-christur.jpg",
  },
  {
    title: "Walttravel",
    category: "Turismo",
    style: "Campanha para agência de viagens",
    duration: "32s",
    video: "/assets/videos/turismo-walttravel.mp4",
    poster: "/assets/posters/turismo-walttravel.jpg",
  },
  {
    title: "Control Dedetizadora",
    category: "Controle de pragas",
    style: "Mascote empresarial em 3D",
    duration: "71s",
    video: "/assets/videos/controle-pragas-control.mp4",
    poster: "/assets/posters/controle-pragas-control.jpg",
  },
  {
    title: "Força Máxima Dedetizadora",
    category: "Controle de pragas",
    style: "Campanha de controle de pragas",
    duration: "45s",
    video: "/assets/videos/controle-pragas-forca-maxima.mp4",
    poster: "/assets/posters/controle-pragas-forca-maxima.jpg",
  },
  {
    title: "Mandecas Tur Viagens",
    category: "Turismo",
    style: "Campanha para os Lençóis Maranhenses",
    duration: "32s",
    video: "/assets/videos/turismo-mandecas.mp4",
    poster: "/assets/posters/turismo-mandecas.jpg",
  },
  {
    title: "Léo Tour",
    category: "Turismo",
    style: "Viagens, transfer e turismo",
    duration: "47s",
    video: "/assets/videos/turismo-leo-tour.mp4",
    poster: "/assets/posters/turismo-leo-tour.jpg",
  },
  {
    title: "Léo Tour — Transfers",
    category: "Turismo",
    style: "Campanha para transfer turístico",
    duration: "35s",
    video: "/assets/videos/turismo-leo-tour-transfer.mp4",
    poster: "/assets/posters/turismo-leo-tour-transfer.jpg",
  },
  {
    title: "Boto da Amazônia",
    category: "Turismo",
    style: "Safari amazônico com mascote 3D",
    duration: "118s",
    video: "/assets/videos/turismo-boto-amazonia.mp4",
    poster: "/assets/posters/turismo-boto-amazonia.jpg",
  },
  {
    title: "Maria José Excursões",
    category: "Turismo",
    style: "Campanha para excursões",
    duration: "36s",
    video: "/assets/videos/turismo-maria-jose.mp4",
    poster: "/assets/posters/turismo-maria-jose.jpg",
  },
] as const;

export type PortfolioItem = (typeof portfolio)[number];

export const filters = [
  "Todos",
  "Turismo",
  "Controle de pragas",
  "Construção civil",
  "Cinematográfico",
  "Educação",
  "Vídeo animado",
  "Outros segmentos",
];

export const packages = [
  {
    id: "profissional-30",
    name: "Vídeo Personalizado 30s",
    duration: "30 segundos • 1 mascote",
    price: "157",
    oldPrice: "197",
    badge: "MAIS ESCOLHIDO",
    description: "Uma produção publicitária curta para destacar sua empresa, produto ou serviço.",
    features: ["1 mascote personalizado", "Roteiro e locução profissional", "Edição, trilha e identidade visual", "Até 5 ajustes no vídeo"],
    featured: true,
    whatsappMessage: "Olá, equipe da VerboVídeo! Vim pelo site e quero contratar o vídeo de 30 segundos por R$ 157.",
  },
  {
    id: "profissional-60",
    name: "Vídeo Personalizado 60s",
    duration: "60 segundos • 1 mascote",
    price: "257",
    oldPrice: "297",
    badge: "APRESENTAÇÃO COMPLETA",
    description: "Mais tempo para apresentar sua empresa, produto ou serviço com detalhes.",
    features: ["1 mascote personalizado", "Roteiro e locução profissional", "Edição, trilha e identidade visual", "Até 5 ajustes no vídeo"],
    featured: false,
    whatsappMessage: "Olá, equipe da VerboVídeo! Vim pelo site e quero contratar o vídeo de 60 segundos por R$ 257.",
  },
  {
    id: "combo-4",
    name: "Combo de 4 ou mais vídeos",
    duration: "Vídeos de 30 segundos",
    price: "100",
    oldPrice: null,
    badge: "MELHOR VALOR POR VÍDEO",
    description: "A partir de 4 vídeos, cada um sai por R$ 100. Pedido mínimo: R$ 400.",
    features: ["1 mascote incluso por vídeo", "Roteiro, locução e edição", "Até 5 ajustes por vídeo"],
    featured: false,
    whatsappMessage: "Olá, equipe da VerboVídeo! Vim pelo site e tenho interesse no combo de 4 ou mais vídeos de 30 segundos por R$ 100 cada.",
  },
];

// Botão de pagamento do pacote: envia para /api/pagamento, que abre o
// Checkout Pro do Mercado Pago (Pix ou cartão, valor total).
export function PlanPaymentForm({ packageId }: { packageId: PacoteId }) {
  const pacote = pacotesPagamento[packageId];
  const [quantity, setQuantity] = useState(COMBO_MINIMO);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [whatsapp, setWhatsapp] = useState("");
  const [formato, setFormato] = useState<FormatoId>(FORMATO_PADRAO);
  const total = pacote.precoUnitario * (pacote.combo ? quantity : 1);
  const emailId = `email-pagamento-${packageId}`;
  const whatsappId = `whatsapp-pagamento-${packageId}`;

  // Ao voltar do Mercado Pago pelo botão "voltar", reativa o botão.
  useEffect(() => {
    const reset = () => setSending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    <form
      className={"plan-pay-form" + (open ? " is-open" : "")}
      method="post"
      action="/api/pagamento"
      onSubmit={(event) => {
        // Primeiro clique: mostra formato, WhatsApp e e-mail (e a quantidade, no combo).
        if (!open) {
          event.preventDefault();
          setOpen(true);
          return;
        }
        setSending(true);
        trackMetaPixelInitiateCheckout({
          value: total,
          contentName: pacote.titulo,
          quantity: pacote.combo ? quantity : 1,
        });
      }}
    >
      <input type="hidden" name="pacote" value={packageId} />
      {open ? (
        <>
          {pacote.combo ? (
            <label className="plan-field">
              <span>Quantidade de vídeos</span>
              <select
                name="quantidade"
                value={quantity}
                onChange={(event) => setQuantity(Number(event.target.value))}
              >
                {Array.from(
                  { length: COMBO_MAXIMO - COMBO_MINIMO + 1 },
                  (_, index) => COMBO_MINIMO + index,
                ).map((value) => (
                  <option key={value} value={value}>
                    {value} vídeos — {formatarReais(value * pacote.precoUnitario)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <fieldset className="plan-format">
            <legend>Formato do vídeo</legend>
            <div className="plan-format-options">
              {(Object.keys(formatosDeVideo) as FormatoId[]).map((id) => (
                <label key={id} className={"plan-format-option" + (formato === id ? " is-selected" : "")}>
                  <input
                    type="radio"
                    name="formato"
                    value={id}
                    checked={formato === id}
                    onChange={() => setFormato(id)}
                  />
                  <span className={"plan-format-shape shape-" + id} aria-hidden="true" />
                  <span className="plan-format-name">{formatosDeVideo[id].rotulo}</span>
                </label>
              ))}
            </div>
            <small className="plan-format-hint">{formatosDeVideo[formato].uso}</small>
          </fieldset>
          <label className="plan-field" htmlFor={whatsappId}>
            <span>Seu WhatsApp com DDD (para a prévia e o contato)</span>
            <input
              id={whatsappId}
              name="whatsapp"
              type="tel"
              autoComplete="tel-national"
              inputMode="numeric"
              maxLength={16}
              placeholder="(83) 99999-9999"
              pattern="\(\d{2}\) \d{4,5}-\d{4}"
              title="Digite o WhatsApp com DDD, por exemplo: (83) 99999-9999"
              value={whatsapp}
              onChange={(event) => setWhatsapp(mascararWhatsApp(event.target.value))}
              required
              autoFocus
            />
          </label>
          <label className="plan-field" htmlFor={emailId}>
            <span>Seu e-mail (recebe o comprovante)</span>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              maxLength={128}
              placeholder="voce@empresa.com.br"
              required
            />
          </label>
        </>
      ) : null}
      <button className="plan-pay-cta" type="submit" disabled={sending}>
        <span>
          {sending
            ? "Abrindo o pagamento…"
            : open
              ? `Ir para o pagamento — ${formatarReais(total)}`
              : `Pagar ${formatarReais(total)}`}
        </span>
        <small>
          Pix ou cartão em até {PARCELAS_MAXIMAS}x (até {PARCELAS_SEM_JUROS}x sem juros) · Mercado Pago
        </small>
      </button>
    </form>
  );
}

export function PricingSection({
  packageWhatsappLinks,
  quoteWhatsappLink,
}: {
  packageWhatsappLinks: Record<string, string>;
  quoteWhatsappLink: string;
}) {
  return (
    <section className="pricing-section" id="formatos">
      <div className="pricing-heading">
        <p className="section-kicker">ESCOLHA O FORMATO IDEAL</p>
        <h2>Qualidade profissional em três opções bem definidas.</h2>
        <p>
          Todos os formatos incluem um mascote personalizado por vídeo. Para vídeos com mais de 60 segundos, consulte nosso atendimento pelo WhatsApp.{" "}
          <a className="pricing-animado-link" href="#video-animado">Prefere sem mascote? Conheça o Vídeo Animado ↓</a>
        </p>
      </div>
      <div className="pricing-grid three-columns">
        {packages.map((item) => (
          <article
            className={"price-card " + (item.featured ? "featured-light" : "")}
            key={item.id}
          >
            <span className="popular-badge">{item.badge}</span>
            <p className="price-name">{item.name}</p>
            <h3>{item.duration}</h3>
            <p className="price-description">{item.description}</p>
            <div
              className="price-value"
              aria-label={
                item.oldPrice
                  ? `De R$ ${item.oldPrice} por R$ ${item.price}`
                  : `R$ ${item.price}`
              }
            >
              <span className="price-label">INVESTIMENTO</span>
              {item.oldPrice ? (
                <del className="price-old" aria-hidden="true">
                  R$ {item.oldPrice}
                </del>
              ) : null}
              <div className="price-current" aria-hidden="true">
                <strong>
                  <small>R$</small>
                  {item.price}
                </strong>
              </div>
              <small className="price-caption">por vídeo</small>
            </div>
            <ul>
              {item.features.map((feature) => (
                <li key={feature}>
                  <span>✓</span>
                  {feature}
                </li>
              ))}
            </ul>
            <PlanPaymentForm packageId={item.id as PacoteId} />
            <a
              className="plan-whatsapp-cta"
              href={packageWhatsappLinks[item.id]}
              target="_blank"
              rel="noreferrer"
              aria-label={`Falar no WhatsApp sobre ${item.name} por R$ ${item.price}`}
            >
              {item.id === "combo-4" ? "Quero o combo no WhatsApp" : "Quero este vídeo no WhatsApp"} <span aria-hidden="true">→</span>
            </a>
          </article>
        ))}
      </div>
      <div className="payment-strip">
        <div>
          <strong>PIX</strong>
          <span>Valor total, com aprovação na hora pelo Mercado Pago</span>
        </div>
        <i />
        <div>
          <strong>CARTÃO</strong>
          <span>Até 12x pelo Mercado Pago, sendo até 3x sem juros</span>
        </div>
        <i />
        <div>
          <strong>PROJETO MAIOR?</strong>
          <span><a href={quoteWhatsappLink} target="_blank" rel="noreferrer">Consulte valores para vídeos acima de 60 segundos pelo WhatsApp.</a></span>
        </div>
      </div>
    </section>
  );
}

// Vídeo Animado: linha à parte, sem mascote, feita por animação digital (código).
// Os preços vêm do catálogo de pagamento (lib/pagamento-catalogo.ts).
export const pacotesAnimados = [
  {
    id: "animado-30",
    name: "Vídeo Animado 30s",
    duration: "30 segundos • até 8 cenas",
    price: String(pacotesPagamento["animado-30"].precoUnitario),
    badge: "DIRETO AO PONTO",
    description: "Animação com textos e ilustrações para apresentar sua empresa, produto ou serviço com clareza.",
    features: [
      "1 estilo de animação à sua escolha",
      "Roteiro e locução profissional",
      "Logomarca da sua empresa no vídeo",
      "Textos e telefone na tela",
      "Trilha leve e capa para o WhatsApp",
      "Até 3 ajustes no vídeo",
    ],
    featured: true,
    whatsappMessage: `Olá, equipe da VerboVídeo! Vim pelo site e quero o Vídeo Animado de 30 segundos por R$ ${pacotesPagamento["animado-30"].precoUnitario}.`,
  },
  {
    id: "animado-60",
    name: "Vídeo Animado 60s",
    duration: "60 segundos • até 15 cenas",
    price: String(pacotesPagamento["animado-60"].precoUnitario),
    badge: "EXPLICAÇÃO COMPLETA",
    description: "Mais tempo para explicar seu serviço do começo ao fim, passo a passo.",
    features: [
      "1 estilo de animação à sua escolha",
      "Roteiro e locução profissional",
      "Logomarca da sua empresa no vídeo",
      "Textos e telefone na tela",
      "Trilha leve e capa para o WhatsApp",
      "Até 5 ajustes no vídeo",
    ],
    featured: false,
    whatsappMessage: `Olá, equipe da VerboVídeo! Vim pelo site e quero o Vídeo Animado de 60 segundos por R$ ${pacotesPagamento["animado-60"].precoUnitario}.`,
  },
];

export const estilosAnimados = [
  { nome: "2D ilustrado", uso: "Cenários e objetos desenhados, ideal para explicar serviços" },
  { nome: "Mão escrevendo", uso: "Quadro ou caderno desenhado na hora, passo a passo" },
  { nome: "Tipográfico", uso: "A mensagem em textos animados, com ritmo e impacto" },
  { nome: "Infográfico", uso: "Números, gráficos e comparativos que ganham vida" },
  { nome: "Fotos animadas", uso: "Suas fotos e produtos em movimento, com textos" },
  { nome: "Motion com logo", uso: "Sua marca em destaque, com as cores da empresa" },
];

// Exemplos da seção: todos os vídeos do portfólio na categoria "Vídeo animado".
// Para incluir um novo, basta adicioná-lo ao portfólio com essa categoria.
export const exemplosAnimados = portfolio.filter((item) => item.category === "Vídeo animado");

export function AnimadoSection({
  packageWhatsappLinks,
}: {
  packageWhatsappLinks: Record<string, string>;
}) {
  return (
    <section className="pricing-section animado-section" id="video-animado">
      <div className="pricing-heading">
        <p className="section-kicker">NOVO • VÍDEO ANIMADO</p>
        <h2>Explique seu serviço com uma animação sob medida.</h2>
        <p>
          Sem mascote: ilustrações, textos e gráficos animados com locução profissional,
          a logomarca e as cores da sua empresa. Texto sempre certinho, visual limpo e ajustes rápidos.
        </p>
      </div>

      {exemplosAnimados.length ? (
        <div
          className={"animado-carrossel" + (exemplosAnimados.length === 1 ? " unico" : "")}
          aria-label="Exemplos de vídeos animados"
        >
          {exemplosAnimados.map((item) => (
            <figure className="animado-exemplo" key={item.video}>
              <video src={item.video} poster={item.poster} controls playsInline preload="none" />
              <figcaption>
                <strong>{item.title}</strong>
                <span>{item.style} • {item.duration}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : null}

      <div className="animado-estilos">
        <p className="animado-estilos-titulo">Escolha o estilo do seu vídeo</p>
        <ul>
          {estilosAnimados.map((estilo) => (
            <li key={estilo.nome}>
              <strong>{estilo.nome}</strong>
              <span>{estilo.uso}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="animado-layout">
        <div className="pricing-grid animado-grid">
          {pacotesAnimados.map((item) => (
            <article
              className={"price-card " + (item.featured ? "featured-light" : "")}
              key={item.id}
            >
              <span className="popular-badge">{item.badge}</span>
              <p className="price-name">{item.name}</p>
              <h3>{item.duration}</h3>
              <p className="price-description">{item.description}</p>
              <div className="price-value" aria-label={`R$ ${item.price}`}>
                <span className="price-label">INVESTIMENTO</span>
                <div className="price-current" aria-hidden="true">
                  <strong>
                    <small>R$</small>
                    {item.price}
                  </strong>
                </div>
                <small className="price-caption">por vídeo</small>
              </div>
              <ul>
                {item.features.map((feature) => (
                  <li key={feature}>
                    <span>✓</span>
                    {feature}
                  </li>
                ))}
              </ul>
              <PlanPaymentForm packageId={item.id as PacoteId} />
              <a
                className="plan-whatsapp-cta"
                href={packageWhatsappLinks[item.id]}
                target="_blank"
                rel="noreferrer"
                aria-label={`Falar no WhatsApp sobre ${item.name} por R$ ${item.price}`}
              >
                Quero este vídeo no WhatsApp <span aria-hidden="true">→</span>
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

// Vídeo completo, com som, aberto ao clicar num card do portfólio.
export function VideoModal({
  item,
  onClose,
}: {
  item: PortfolioItem | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!item) return;

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="video-modal"
      role="dialog"
      aria-modal="true"
      aria-label={"Vídeo: " + item.title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="video-modal-panel">
        <button
          className="video-modal-close"
          type="button"
          onClick={onClose}
          aria-label="Fechar vídeo"
        >
          ×
        </button>
        <div className="video-modal-player">
          <video
            src={item.video}
            poster={item.poster}
            controls
            autoPlay
            playsInline
          />
        </div>
        <div className="video-modal-copy">
          <span>{item.category}</span>
          <h2>{item.title}</h2>
          <p>{item.style}</p>
        </div>
      </div>
    </div>
  );
}
