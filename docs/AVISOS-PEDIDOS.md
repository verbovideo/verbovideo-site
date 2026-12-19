# Avisos privados de pedidos

Recurso opt-in: sem AVISOS_PEDIDOS_DB, o checkout não grava avisos e o painel
fica indisponível. A ativação pública exige aprovação para infraestrutura e
para o remetente, e um teste integral antes do deploy. Nenhum contato de cliente
é gravado nesta base nem incluído no e-mail. Não há importação de pedidos antigos.

Requisitos:
- Uma instância única de Render **com armazenamento persistente**. Configure
  AVISOS_PEDIDOS_DB apontando para um arquivo SQLite dentro do volume, nunca em
  armazenamento efêmero. Use um volume separado e credencial de teste na prévia.
- AVISOS_PAINEL_SENHA: senha exclusiva aleatória longa, entregue por canal seguro.
  Painel /painel-pedidos, usuário carla. Use somente HTTPS em produção.
- AVISOS_RESEND_API_KEY: chave restrita ao envio; AVISOS_EMAIL_DE: remetente
  verificado; AVISOS_EMAIL_PARA: endereço da proprietária a confirmar. Não
  registre credenciais no Git nem compartilhe dados de clientes com o remetente.

O registro ocorre após o Mercado Pago devolver um checkout válido. A consulta é
feita no servidor, em ciclos de um minuto, exclusivamente para IDs registrados,
por até 45 dias. Pagamento aprovado exige ID, referência, moeda, estado
acreditado e total conferidos na API. O painel atualiza periodicamente e lista
os 50 pedidos mais recentes. O envio sai de uma fila persistente. Repetições usam
a mesma chave de idempotência; confira falhas de entrega no painel do provedor.
Pedidos de sandbox não geram avisos da operação.

Teste local sem cobranças nem e-mails reais:
`node --test tests/avisos-pedidos.test.mjs`
