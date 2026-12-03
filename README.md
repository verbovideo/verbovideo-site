# VerboVídeo

Site e plataforma de contratação e acompanhamento audiovisual em TypeScript, React e Vinext, hospedados no Render.

**Branch de trabalho:** `dezembro-checkout-etapa-1` · **PR:** [#1](https://github.com/verbovideo/verbovideo-site/pull/1).

A `main` está ligada ao deploy automático. A plataforma está em homologação e bloqueia pagamentos reais. Não mesclar antes da validação.

## Documentação

[Implementação, variáveis de ambiente, testes e pendências](docs/PLATAFORMA.md).

O site é independente do Verbo Gestão. O schema `vv_site` só será instalado no banco escolhido pela proprietária. Nenhum banco externo foi conectado por esta implementação.

## Desenvolvimento

```sh
npm ci --include=dev
npm run dev -- --port 3102 --hostname 127.0.0.1
npm run typecheck
npm test
npm run build
npm run test:rendered
```

A interface continua disponível sem banco, mas a criação de pedidos exige banco, configuração segura e liberação explícita do ambiente de teste. A documentação lista as dependências ainda não configuradas.

## Estrutura

- `app/home.tsx`: página comercial existente, portfólio e campanha.
- `app/checkout`, `app/pedido`, `app/admin`: checkout, portal privado e painel.
- `app/api/commerce/[...path]/route.ts`: APIs autenticadas.
- `lib/commerce`: regras de preço, pagamentos, acesso, produção, armazenamento e notificações.
- `db/migrations`: migração PostgreSQL transacional.
- `tests`: testes de negócio, banco local PostgreSQL/PGlite, renderização e analytics.
- `scripts`: provisionamento, execução Render e manutenção.

As referências do template antigo Sites/Cloudflare estão preservadas em [LEGACY-SITES.md](docs/LEGACY-SITES.md); não são o procedimento de deploy atual no Render.
