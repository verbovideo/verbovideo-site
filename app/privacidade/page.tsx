import s from "../commerce.module.css";
export default function Privacy() {
  return (
    <main className={s.shell}>
      <a className={s.brand} href="/">
        VerboVídeo
      </a>
      <h1>Política de privacidade</h1>
      <p>
        Versão 02/12/2026. Minuta para validação antes da ativação das vendas
        reais.
      </p>
      <section className={s.card}>
        <h2>Dados e finalidades</h2>
        <p>
          Tratamos nome, empresa, e-mail, WhatsApp, briefings, materiais,
          histórico de produção e informações de pagamento para preparar,
          executar e acompanhar o serviço, prestar atendimento e cumprir
          obrigações legais. Dados de cartão são processados pelo Mercado Pago e
          não são armazenados pela VerboVídeo.
        </p>
        <h2>Acesso e compartilhamento</h2>
        <p>
          A equipe autorizada acessa os pedidos para executar as produções.
          Provedores de hospedagem, armazenamento, e-mail e pagamento podem
          tratar dados conforme suas funções. Arquivos e pedidos são
          disponibilizados por acesso privado; não compartilhe seu link de
          acompanhamento.
        </p>
        <h2>Medição do site</h2>
        <p>
          O site mantém integrações de Google Analytics, Meta Pixel e medição de
          anúncios para analisar visitas e campanhas. Parâmetros de campanha
          podem ser associados ao pedido. Os novos eventos do checkout não
          incluem os textos dos briefings, materiais, nome, telefone ou e-mail.
          As áreas de pedidos e administração não inicializam os scripts de
          medição.
        </p>
        <h2>Direitos e retenção</h2>
        <p>
          Você pode solicitar informações sobre o tratamento, acesso, correção,
          eliminação nos casos aplicáveis e exercer os demais direitos previstos
          na LGPD pelo WhatsApp da VerboVídeo. A identificação do solicitante
          será verificada para proteger os dados. Os prazos de retenção, a
          identificação completa da responsável e os provedores utilizados devem
          ser definidos e validados antes da operação comercial.
        </p>
        <p>
          <a
            href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm"
            rel="noreferrer"
          >
            Consultar a LGPD
          </a>{" "}
          ·{" "}
          <a href="https://wa.me/5583993325369">
            Solicitar atendimento sobre privacidade
          </a>
        </p>
      </section>
    </main>
  );
}
