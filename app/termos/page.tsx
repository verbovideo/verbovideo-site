import { ADJUSTMENT_TERMS, TERMS_VERSION } from "@/lib/commerce/catalog";
import s from "../commerce.module.css";
export default function Terms() {
  return (
    <main className={s.shell}>
      <a className={s.brand} href="/">
        VerboVídeo
      </a>
      <h1>Termos de contratação</h1>
      <p>
        Versão {TERMS_VERSION}. Minuta para validação jurídica antes da ativação
        das vendas reais.
      </p>
      <section className={s.card}>
        <h2>Produção contratada</h2>
        <p>
          O resumo do pedido identifica duração, quantidade, personagens, preço
          e disponibilidade. Projetos de maior duração ou complexidade dependem
          de orçamento personalizado. O Essencial não inclui mascotes ou
          personagens principais; os planos personalizados incluem um mascote
          por vídeo.
        </p>
        <h2>Pagamento e prazo</h2>
        <p>
          O pagamento pelo site é integral e processado pelo Mercado Pago. A
          produção depende da confirmação do pagamento, recebimento dos
          materiais e aprovação do roteiro e mascote, quando aplicável. A
          disponibilidade e os prazos da primeira entrega e dos ajustes são
          informados antes do pagamento. A contagem do prazo é registrada pela
          equipe após essas condições serem atendidas.
        </p>
        <h2>Aprovação e ajustes</h2>
        <p>{ADJUSTMENT_TERMS}</p>
        <p>
          A aprovação identifica a versão, data e hora. Pedidos fora do escopo
          serão avaliados pela equipe e nenhum adicional será cobrado sem
          autorização do cliente. O download final é liberado após a aprovação.
        </p>
        <h2>Materiais e direitos de uso</h2>
        <p>
          O cliente deve ter autorização para utilizar imagens, marcas, vozes e
          demais materiais enviados. As condições específicas de licenciamento e
          uso do vídeo serão confirmadas no atendimento, quando necessárias.
        </p>
        <h2>Cancelamento e reembolso</h2>
        <p>
          Solicitações devem ser encaminhadas pelo WhatsApp, com o número do
          pedido. Serão respeitados o direito de arrependimento e os demais
          direitos previstos na legislação aplicável, inclusive o prazo de sete
          dias nas hipóteses do artigo 49 do Código de Defesa do Consumidor. A
          política não impõe renúncia automática de direitos pelo início da
          produção. A equipe registrará a solicitação e comunicará o resultado e
          o processamento do reembolso pelo meio de pagamento.
        </p>
        <p>
          <a
            href="https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm"
            rel="noreferrer"
          >
            Consultar o Código de Defesa do Consumidor
          </a>
        </p>
        <h2>Atendimento</h2>
        <p>
          <a href="https://wa.me/5583993325369">
            WhatsApp da VerboVídeo: (83) 99332-5369
          </a>
          . A identificação empresarial completa e as condições finais devem ser
          revisadas pela proprietária antes de disponibilizar contratações
          reais.
        </p>
      </section>
    </main>
  );
}
