# Plataforma VerboVídeo — implementação em homologação

Atualizado em 03/12/2026. Este código continua o repositório `verbovideo/verbovideo-site`, na branch `dezembro-checkout-etapa-1`, PR #1. Não foi iniciado outro projeto, criado serviço pago, alterada a `main` ou realizado deploy.

## Infraestrutura verificada

- Serviço Render: `verbovideo-site`, `srv-dc0aag61egvs738gtmig`, Node, Starter, publicação automática da `main`.
- Domínio público respondeu HTTP 200; `www.verbovideo.com.br` aponta para `verbovideo-site.onrender.com`. A origem identifica Render. Cloudflare aparece como camada de distribuição do Render.
- O código original continha exemplos de Cloudflare D1 e autenticação por cabeçalhos da hospedagem Sites, sem tabelas do negócio. Esses exemplos não são usados na plataforma Render. Não confiar em cabeçalhos `oai-authenticated-user-*` para autenticar este servidor público.
- Foram encontrados bancos de outros sistemas, incluindo `verbo-gestao-db`. Nenhum foi ligado ao site nem modificado. A consulta de esquema foi impedida pela restrição de rede do banco; essa restrição foi preservada.
- A proprietária informou que a credencial de teste do Mercado Pago já está no Render. Seu valor não foi lido, copiado ou exposto.

## Funcionalidades implementadas no código

1. Vídeos de 30 segundos de R$ 197 por R$ 157, de 60 segundos de R$ 297 por R$ 257, e combo de pelo menos quatro vídeos de 30 segundos a R$ 100 por unidade (mínimo de R$ 400). O Essencial não aceita novas contratações, extras individuais de R$ 50. Cálculo em centavos no servidor, validação estrita, bloqueio de descontos não previstos e projetos complexos fora do checkout.
2. Checkout em quatro etapas; cliente, briefing individual, materiais, revisão, aceite versionado e pagamento integral. Disponibilidade e preço são revalidados ao criar o pedido.
3. PostgreSQL com schema próprio `vv_site`; migração transacional e repetível. Clientes, pedidos, produções, briefings, arquivos, versões, aprovações, ajustes, pagamentos, históricos, capacidade, notificações, administradores, sessões e auditoria.
4. Orders API do Checkout Pro: `POST /v1/orders`, `type=online`, `processing_mode=manual`, chave de idempotência estável, URLs de retorno e `checkout_url` validada. Nenhum cartão passa pelo servidor do site.
5. Webhook com HMAC, validação de timestamp, consulta da order na API e conferência de referência, valor, BRL e ambiente de teste. A URL de retorno não confirma pagamento. Repetições e eventos antigos não duplicam confirmações.
6. Acesso administrativo por senha com scrypt, sessões revogáveis, cookies HttpOnly/SameSite/Secure e perfis owner/producer. Acesso do cliente por token de 256 bits derivado de segredo do servidor, prazo de 90 dias e rotação que revoga os links anteriores. Tokens de clientes entram pelo fragmento e são trocados por cookie; não são enviados como query string.
7. Painel de pedidos com filtros de cliente, data e status, indicadores, briefings, arquivos, atualização de produção, envio de versões, liberação final, valores, promoção, prazos e capacidade. Links manuais de WhatsApp não enviam mensagens automaticamente.
8. Portal do cliente com status separado de pagamento/produção, histórico, complementação do briefing, envio de materiais, player da versão, aprovação e solicitação de ajustes. Até cinco solicitações por vídeo; repetição não consome duas vezes. Solicitações fora do escopo vão à avaliação comercial sem cobrança automática.
9. Arquivos em bucket S3 compatível, por chaves aleatórias e URLs assinadas de 60 segundos. Tipos aceitos: JPEG, PNG, MP4 e PDF, com verificação de assinatura e limite de 20 MB por arquivo. Download final requer pagamento confirmado e versão aprovada/liberada.
10. Reservas de capacidade serializadas no banco. Pedidos expirados sem tentativa de pagamento liberam vagas. Tentativas com resposta incerta do provedor mantêm reserva até conciliação, evitando liberar uma vaga de uma cobrança que talvez exista.
11. Fila persistente de e-mails, notificações de pedido, pagamento, vídeo pronto e download. Worker periódico opcional no mesmo serviço, sem contratar outro serviço; reenvio manual no painel. SMTP precisa ser configurado e validado. Entrega por SMTP é pelo menos uma tentativa, não exatamente uma entrega: timeout após aceitação pelo servidor pode causar repetição; o Message-ID é estável.
12. Identidade natalina configurável, faixa, partículas, CTAs, modal promocional uma vez por sessão, carrossel com pausa/interação, filtros e 29 vídeos preservados. Movimento reduzido respeitado.
13. GA, Meta Pixel e medição OpenAI existentes preservados nas páginas públicas. Eventos de planos, início de checkout, briefing e pedido. Scripts de medição não são inicializados nas páginas privadas. Compras de teste não geram Purchase em contas de anúncios reais.

## O que ainda não está validado ou concluído

- **Não está pronto para vendas reais.** A API recusa credenciais que não comecem com `TEST-` e ambiente diferente de `test`. Não existe variável que habilite cobranças reais; a ativação exigirá alteração revisada após autorização da proprietária.
- Banco real do site, credencial restrita ao schema, backups e política de retenção ainda precisam ser definidos. Não reutilizar banco de outro produto sem decisão explícita da proprietária.
- Bucket privado e SMTP ainda não foram identificados/configurados. Assinatura de arquivo é validação básica; antes de receber arquivos de clientes em produção, definir varredura antimalware/quarentena, quotas de armazenamento e limpeza de objetos órfãos.
- Checkout no ambiente real de teste do Mercado Pago, Pix/cartão/parcelamento, recusas e notificações externas precisam de homologação com a aplicação existente. Os testes locais usam fixtures e mocks, sem cobrança externa.
- O código reconhece estados de reembolso parcial/total e contestação presentes na order consultada. A recepção de notificações opcionais específicas de chargeback e a obtenção dos valores líquidos/taxas ainda precisam de integração com os contratos oficiais desses recursos. O painel mostra “Indisponível” para taxas/líquido; não os estima.
- Pixel Purchase e evento de pagamento confirmado para publicidade de produção permanecem desativados. Antes de habilitar vendas reais, implementar e testar o emissor de conversões com deduplicação persistente (tabela `conversions` preparada) e tratamento de consentimento. A presença da tabela não significa que essa emissão esteja concluída.
- Termos e privacidade são minutas. Validar identificação empresarial, cancelamentos/reembolsos, licenciamento, provedores, retenção e consentimento com a proprietária/assessoria jurídica.
- Fluxos completos do painel e portal com banco/bucket/SMTP conectados, concorrência real de conexões PostgreSQL, auditoria de permissões do bucket e recuperação de backups ainda precisam de homologação. PGlite executa PostgreSQL local para testes, mas não comprova comportamento de rede nem concorrência entre instâncias.
- O carrossel percorre os itens suavemente e inverte o sentido nos extremos. Não duplica os vídeos nem inicia todos os players. Verificar manualmente animação com movimento reduzido desligado e áudio em dispositivos reais.
- Notificações e conciliação periódicas só rodam com o comando de inicialização da plataforma e `SITE_MAINTENANCE_ENABLED=true`. O comando atual do Render não foi alterado.

## Variáveis de ambiente

Todas são do servidor. Nunca usar prefixo `NEXT_PUBLIC_` para credenciais. Não salvar valores secretos no Git, terminal de histórico, capturas, mensagens ou logs.

| Variável | Uso |
|---|---|
| `SITE_URL` | Origem HTTPS da homologação; usada para CSRF e retorno. Local em modo dev pode usar `http://127.0.0.1:3102`. |
| `SITE_DATABASE_URL` | PostgreSQL escolhido para o site, com usuário dedicado. Não apontar automaticamente ao Verbo Gestão. |
| `SITE_DATABASE_SSL` | `true` exige TLS com certificado validado quando o endpoint exigir TLS. Não desativar validação de certificados. |
| `SITE_LINK_SECRET` | Segredo aleatório com ao menos 32 caracteres; rotacioná-lo invalida a derivação de novos links e requer rotação dos tokens existentes. |
| `SITE_TEST_CHECKOUT_ENABLED` | `true` libera apenas o checkout de homologação. Ausente mantém criação de pedidos bloqueada. |
| `MERCADO_PAGO_ENV` | Obrigatoriamente `test`. |
| `MERCADO_PAGO_ACCESS_TOKEN` | Credencial de teste existente; nunca exposta pelo código. |
| `MERCADO_PAGO_WEBHOOK_SECRET` | Assinatura secreta da configuração de Webhooks da aplicação. |
| `MERCADO_PAGO_SELLER_ID` | Opcional: ID esperado do vendedor; validação adicional da resposta. |
| `SITE_S3_ENDPOINT` | Endpoint do bucket S3 compatível escolhido. Omitir para AWS S3 padrão. |
| `SITE_S3_REGION` | Região do armazenamento, ou `auto` se suportado pelo provedor. |
| `SITE_S3_BUCKET` | Bucket privado. Bloquear acesso público e usar usuário limitado ao prefixo `verbovideo/`. |
| `SITE_S3_ACCESS_KEY`, `SITE_S3_SECRET_KEY` | Credenciais do armazenamento. |
| `SITE_SMTP_HOST`, `SITE_SMTP_PORT` | SMTP do provedor autorizado; porta 465 (TLS) ou 587 (STARTTLS obrigatório). |
| `SITE_SMTP_USER`, `SITE_SMTP_PASSWORD`, `SITE_SMTP_FROM` | Autenticação e remetente verificado. |
| `SITE_MAINTENANCE_ENABLED` | `true` ativa worker no comando `npm run start:platform`. |
| `SITE_ADMIN_EMAIL`, `SITE_ADMIN_PASSWORD` | Só para provisionar a primeira administradora; senha mínima de 14 caracteres. Remover após executar setup. |

## Preparação e operação

1. Manter o trabalho nesta branch e o PR como rascunho. Não mesclar antes da homologação.
2. Escolher banco e armazenamento privados, e-mail e ambiente isolado de homologação. Não contratar nada pago sem autorização.
3. No ambiente escolhido, configurar as variáveis pelo painel seguro. Executar `npm ci --include=dev`, `npm run typecheck`, `npm test`, `npm run build` e `npm run test:rendered`.
4. Executar `npm run db:migrate` com a credencial do banco escolhido. A migração cria apenas `vv_site`; não remove tabelas. Backup antes de qualquer migração em banco compartilhado.
5. Provisionar a proprietária com `npm run admin:setup`, usando variáveis temporárias. Esse comando troca o hash da senha e revoga sessões desse e-mail. Remover as variáveis temporárias depois.
6. Configurar em Mercado Pago a URL HTTPS `/api/commerce/webhook`, selecionar o tópico de orders da aplicação (a documentação chama `orders_v2`) e salvar a assinatura secreta no servidor. O payload aceito é `type=order`, `live_mode=false`.
7. Para notificações e conciliação automáticas no mesmo serviço: usar `npm run start:platform` e habilitar `SITE_MAINTENANCE_ENABLED`. O wrapper inicia o servidor e um único worker, encerrando ambos se um falhar. Também é possível executar `npm run maintenance` por agendamento já existente autorizado. Nenhum agendamento externo foi criado.
8. Realizar a matriz de homologação abaixo. Manter pedidos reais bloqueados até a autorização e implementação final de produção.

Para desenvolvimento local, `npm run dev -- --port 3102 --hostname 127.0.0.1`. Os comandos de banco não carregam `.env.local` automaticamente; exportar variáveis no processo ou executar `node --env-file=.env.local --import tsx scripts/commerce-setup.ts migrate`. O arquivo `.env.local` é ignorado pelo Git.

## Testes e evidências

- Compilação TypeScript e build Vinext/Render passaram.
- Testes de negócio em `tests/commerce.test.ts`: preços, extras, promoção, aceite, migração, persistência, idempotência, capacidade, conferência do provedor, assinatura, replay, estados, credenciais de produção bloqueadas, privacidade, sessão, CSRF, limite de JSON, rate limit, uploads inválidos, cinco ajustes, aprovação e liberação.
- Testes existentes de renderização/analytics em `tests/rendered-html.test.mjs` adaptados à saída Node do Render e aos novos planos; integrações de anúncios e atribuição continuam verificadas.
- Navegador local: página inicial e acesso ao checkout; total de R$ 350 para três vídeos de Natal + um mascote; viewport 390px sem overflow horizontal; filtro Educação; 29 vídeos após retornar a Todos; player com controles e áudio habilitado; login administrativo; movimento reduzido reconhecido.
- No Windows, `vinext start` 0.0.50 apresentou 404 nos recursos estáticos por caminhos de cache usando separadores de Windows. O código da dependência mostra `path.relative` usado como chave de URL. A prévia visual foi validada em `vinext dev`; não foi aplicada alteração na dependência. Fazer smoke test dos assets no Render/Linux antes de publicar.
- A primeira execução local de um teste duplicado falhou porque o adaptador de testes contava linhas de SELECT incorretamente; o adaptador foi corrigido e os testes refeitos.
- A dependência `pg-native`, opcional ao `pg`, causava erro de resolução no Vite dev. Bibliotecas de servidor foram externalizadas no ambiente RSC, preservando-as fora do bundle do navegador.

## Matriz de homologação externa ainda necessária

Criar pedido Pix e cartão de teste (quatro vídeos sem extras, total de R$ 400; confirmar que três vídeos não qualificam para o combo); aprovar/recusar/cancelar; repetir webhook; simular timeout de criação; confirmar nenhum status pago por retorno falso; testar acesso cruzado de dois clientes e usuário produtor; enviar/abrir arquivo privado; repetir aprovação e ajustes; testar sexto ajuste e solicitação fora de escopo; baixar final apenas liberado; enviar e-mail e repetir worker; testar reserva concorrente, expiração e replanejamento; testar promoção expirada/desativada, mobile, teclado e movimento reduzido; confirmar nenhum Purchase de sandbox nos anúncios.

## Referências oficiais consultadas

- [Orders: criação](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/create-order)
- [Orders: notificações](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/notifications)
- [Orders: URLs de retorno](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/web-integration/configure-back-urls)
- [Orders: status](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/payment-management/status/order-status)
- [Orders: testes](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro-orders/integration-test-introduction)
- [Código de Defesa do Consumidor](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm)
- [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm)
