import assert from 'node:assert/strict';
import {test} from 'node:test';
import { criarPrevia, iniciarHospedagem, NOME } from './site.mjs';

test('Home e painel privado: sininho restrito, dois estados e leitura',async t=>{
  let tempo=200_000;
  const origin='https://previa.example.test';
  const ses=(sub,expira=500_000)=>({verificada:true,sub,expira,csrf:'somente-fixture'});
  const fixture=new Map([['test=owner',ses('owner-fixture')],['test=other',ses('other-fixture')],['test=expired',ses('owner-fixture',1)]]);
  const server=criarPrevia({ownerSub:'owner-fixture',origin,agora:()=>tempo,resolverSessao:async req=>fixture.get(req.headers.cookie)});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const base='http://127.0.0.1:'+server.address().port;
  const req=(path,opt={})=>fetch(base+path,{redirect:'manual',...opt});
  const headers={cookie:'test=owner'};
  const outer=['', 'test=other','test=expired'];
  for(const [i,cookie] of outer.entries()){
    const h={cookie,'oai-authenticated-user-email':'example@example.test'};
    assert.doesNotMatch(await (await req('/',{headers:h})).text(),/<details|VV-FICT|class="n"/);
    assert.equal((await req('/painel-pedidos',{headers:h})).status,i===1?403:401);
    assert.equal((await req('/painel-pedidos/lidos',{method:'POST',headers:h})).status,i===1?403:401);
  }
  const inicio=await req('/',{headers});assert.equal(inicio.status,200);
  assert.match(inicio.headers.get('cache-control'),/no-store/);
  const a=await inicio.text();assert.match(a,/class="n">2/);assert.match(a,/VV-FICT-002/);assert.doesNotMatch(a,/Pagamento aprovado/);
  const marcar=(ids,site=origin,csrf='somente-fixture')=>{const body=new URLSearchParams({csrf});ids.forEach(id=>body.append('id',id));return req('/painel-pedidos/lidos',{method:'POST',headers:{...headers,origin:site},body});};
  assert.equal((await marcar(['VV-FICT-001:pendente'],'https://outro.example.test')).status,403);
  assert.equal((await marcar(['VV-FICT-001:pendente'],origin,'errado')).status,403);
  assert.equal((await marcar(['VV-FICT-001:pendente','VV-FICT-002:pendente'])).status,303);
  assert.match(await (await req('/',{headers})).text(),/class="n">0/);
  tempo+=90_000;
  for(let i=0;i<2;i++){
    const b=await (await req('/painel-pedidos',{headers})).text();
    assert.equal((b.match(/Pagamento aprovado/g)||[]).length,1);
    assert.equal((b.match(/Pedido aguardando pagamento/g)||[]).length,2);
    assert.match(b,/class="n">1/);
  }
  assert.equal((await marcar(['VV-FICT-001:pago'])).status,303);
  assert.match(await (await req('/',{headers})).text(),/class="n">0/);
});
test('Deploy fica fechado por padrão e recusa ambiente incompatível',async t=>{
  assert.throws(()=>iniciarHospedagem({RENDER_SERVICE_NAME:'verbovideo-site',PORT:'0'}),/recusada/);
  for(const k of ['MERCADO_PAGO_ACCESS_TOKEN','DATABASE_URL','GOOGLE_CLIENT_SECRET','RESEND_API_KEY'])assert.throws(()=>iniciarHospedagem({RENDER_SERVICE_NAME:NOME,PORT:'0',[k]:'fixture'}),/recusada/);
  const s=iniciarHospedagem({RENDER_SERVICE_NAME:NOME,PORT:'0'});t.after(()=>new Promise(r=>s.close(r)));
  await new Promise(r=>s.once('listening',r));
  const base='http://127.0.0.1:'+s.address().port;
  assert.equal((await fetch(base+'/saude')).status,200);
  assert.equal((await fetch(base+'/painel-pedidos')).status,401);
  assert.doesNotMatch(await (await fetch(base)).text(),/<details|VV-FICT|class="n"/);
});
