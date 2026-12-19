import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { atenderPainel, registrarNovoPedido, processarAvisos } from '../lib/avisos-pedidos.mjs';

test('pedido pendente e pagamento confirmado, isolamento do painel e deduplicação', async t => {
  const dir=mkdtempSync(join(tmpdir(),'verbo-avisos-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  process.env.AVISOS_PEDIDOS_DB=join(dir,'teste.sqlite');
  process.env.AVISOS_PAINEL_SENHA='senha-apenas-teste-local-mais-de-24';
  const server=createServer((req,res)=>{if(!atenderPainel(req,res)){res.writeHead(404);res.end();}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const painel=`http://127.0.0.1:${server.address().port}/painel-pedidos`;
  const auth={Authorization:'Basic '+Buffer.from('carla:'+process.env.AVISOS_PAINEL_SENHA).toString('base64')};
  const pedido={id:'ORD01ABCDEFGHJK',referencia:'VV-20261219-ABCDEF01',pacote:'Combo <4> vídeos',centavos:40000};
  const inicio=Date.now();
  const pagamentos=[];
  const fake=async item=>{pagamentos.push(item.tipo); return true;};
  const run=(offset,override={})=>processarAvisos({agora:inicio+offset,transporte:fake,consultarPedido:async()=>({
    id:pedido.id,external_reference:pedido.referencia,status:'processed',status_detail:'accredited',total_amount:'400.00',total_paid_amount:'400.00',currency:'BRL',...override
  })});
  assert.equal((await fetch(painel)).status,401);
  registrarNovoPedido({...pedido,id:'ORDTST01ABCDEFGHJK'},inicio);
  registrarNovoPedido(pedido,inicio);
  registrarNovoPedido(pedido,inicio);
  const pendente=await fetch(painel,{headers:auth});
  assert.equal(pendente.headers.get('cache-control'),'private, no-store');
  const pendenteHtml=await pendente.text();
  assert.match(pendenteHtml,/Combo &lt;4&gt; vídeos/);
  assert.equal(pendenteHtml.match(/VV-20261219-ABCDEF01/g).length,1);
  assert.match(pendenteHtml,/aguardando pagamento/);
  await run(0,{total_paid_amount:'157.00'});
  assert.deepEqual(pagamentos,['novo']);
  assert.match(await (await fetch(painel,{headers:auth})).text(),/aguardando pagamento/);
  await run(60_000,{status:'processed',external_reference:'VV-20261219-00000000'});
  assert.deepEqual(pagamentos,['novo']);
  await run(120_000);
  await run(180_000);
  assert.deepEqual(pagamentos,['novo','aprovado']);
  assert.match(await (await fetch(painel,{headers:auth})).text(),/Pagamento aprovado em/);
});
