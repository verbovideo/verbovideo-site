import { createServer } from 'node:http';

export const NOME='verbovideo-sininho-teste';
const css=`*{box-sizing:border-box}body{margin:0;background:#eff4fa;color:#152c47;font:16px system-ui,sans-serif}header{background:#fff;border-bottom:1px solid #dae4f1}nav{max-width:960px;margin:auto;min-height:70px;padding:12px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}.marca{font-weight:850;color:#153258;text-decoration:none;font-size:1.2rem}.marca span{color:#c65113}main{max-width:960px;margin:0 auto;padding:64px 22px 28px}h1{font-size:clamp(2.1rem,6vw,3.4rem);line-height:1.08;margin:1rem 0}p{line-height:1.5;max-width:55ch}.tag{font-size:.85rem;font-weight:750;letter-spacing:.05em;color:#345b88}a,summary,button{color:#244e82;font-weight:750}summary{cursor:pointer}summary svg{vertical-align:middle;margin-right:6px}.n{background:#184e92;color:white;border-radius:999px;padding:2px 8px;font-size:.85em}details{position:relative}.avisos{position:absolute;right:0;top:34px;width:min(420px,calc(100vw - 44px));box-shadow:0 12px 40px #0e253630;background:white;border:1px solid #d2deee;border-radius:14px;padding:16px;z-index:1}ul{list-style:none;padding:0;margin:0}li{padding:12px 0;border-bottom:1px solid #dae4f1}small{display:block;color:#496581;margin-top:4px}button{margin-top:12px;padding:8px;background:#eff4fa;border:1px solid #a9bfdc;border-radius:8px;cursor:pointer}footer{max-width:960px;margin:24px auto;padding:16px 22px;color:#496581} a:focus-visible,summary:focus-visible,button:focus-visible{outline:3px solid #2764a8;outline-offset:4px}`;
const sino='<svg width="21" height="21" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/></svg>';
const reais=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const pedidos=[{id:'VV-FICT-001',pacote:'Vídeo de 30 segundos',valor:157},{id:'VV-FICT-002',pacote:'Combo de 4 vídeos',valor:400}];
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const documento=(conteudo,nav='')=>`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VerboVídeo · Prévia isolada</title><style>${css}</style><header><nav><a class="marca" href="/">Verbo<span>Vídeo</span></a>${nav}</nav></header><main>${conteudo}</main><footer>Ambiente fictício separado. Sem pagamento, dados de clientes ou e-mail.</footer></html>`;

export function criarPrevia({resolverSessao=async()=>null, ownerSub=null, origin, agora=Date.now, atrasoMs=90_000}={}) {
  const eventos=new Map(), lidos=new Set();
  let inicio=null;
  function evento(p,tipo){const id=p.id+':'+tipo;if(!eventos.has(id)) eventos.set(id,{id,p,tipo});}
  for(const p of pedidos)evento(p,'pendente');
  function montarSino(sessao,aberto=false) {
    const lista=[...eventos.values()].reverse(), novos=lista.filter(e=>!lidos.has(e.id));
    const itens=lista.map(e=>`<li><strong>${e.tipo==='pago'?'Pagamento aprovado':'Pedido aguardando pagamento'}</strong><small>${esc(e.p.pacote)} · ${reais.format(e.p.valor)} · ${esc(e.p.id)}${e.tipo==='pago'?' · confirmação fictícia':''}${lidos.has(e.id)?'':' · não lido'}</small></li>`).join('');
    const form=novos.length ? `<form method="post" action="/painel-pedidos/lidos"><input type="hidden" name="csrf" value="${esc(sessao.csrf)}">${novos.map(e=>`<input type="hidden" name="id" value="${esc(e.id)}">`).join('')}<button>Marcar como lidos</button></form>`:'';
    return `<details${aberto?' open':''}><summary aria-label="Avisos de pedidos, ${novos.length} não lidos">${sino}Pedidos <span class="n">${novos.length}</span></summary><div class="avisos"><ul>${itens}</ul>${form}<p><a href="/painel-pedidos">Atualizar avisos</a></p></div></details>`;
  }
  return createServer(async(req,res)=>{
    try {
      res.setHeader('Cache-Control','private, no-store');
      res.setHeader('X-Robots-Tag','noindex, nofollow');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
      const path=req.url?.split('?')[0];
      function responder(status,body,headers={}){
        res.writeHead(status,{'Content-Type':'text/html; charset=utf-8',...headers});
        res.end(req.method==='HEAD'?undefined:body);
      }
      if(path==='/saude' && req.method==='GET')return responder(200,'OK');
      if(!['/','/painel-pedidos','/painel-pedidos/lidos'].includes(path)) return responder(404,documento('<h1>Página não encontrada</h1>'));
      const sessao=await resolverSessao(req);
      const ativa=Boolean(sessao&&sessao.verificada===true&&sessao.expira>agora()&&typeof sessao.csrf==='string'&&sessao.csrf.length>0);
      const temAcesso=Boolean(ativa&&ownerSub&&sessao.sub===ownerSub);
      if(path==='/' && ['GET','HEAD'].includes(req.method))return responder(200,documento('<p class="tag">PRÉVIA DA VERBOVÍDEO</p><h1>Vídeos profissionais para sua empresa</h1><p>Prévia da página inicial para testar os avisos de pedidos.</p>'+(!temAcesso?'<p>O painel é privado. O login Google ainda não foi habilitado neste ambiente.</p>':''),temAcesso?(atualizar(),montarSino(sessao)):'')); 
      if(!temAcesso) return responder(ativa?403:401,documento('<h1>Área privada</h1><p>Acesso não autorizado.</p>'));
      function atualizar(){const t=agora();inicio??=t;if(t-inicio>=atrasoMs)evento(pedidos[0],'pago');}
      if(path==='/painel-pedidos' && ['GET','HEAD'].includes(req.method)){
        atualizar();
        return responder(200,documento('<p class="tag">ÁREA PRIVADA · TESTE</p><h1>Avisos de pedidos</h1><p>Todos os pedidos nesta prévia são fictícios.</p>',montarSino(sessao,true)));
      }
      if(path==='/painel-pedidos/lidos' && req.method==='POST'){
        if (req.headers.origin!==origin || req.headers['sec-fetch-site']==='cross-site' || !req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'))return responder(403,'Origem inválida.');
        let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>4096)return responder(413,'Requisição muito grande.');}
        const form=new URLSearchParams(body), ids=form.getAll('id');
        if(form.get('csrf')!==sessao.csrf || !ids.length || ids.length>3 || ids.some(i=>!eventos.has(i)))return responder(403,'Solicitação inválida.');
        for(const id of ids)lidos.add(id);
        return responder(303,'',{Location:'/painel-pedidos'});
      }
      return responder(405,'Método inválido.');
    }catch{if(!res.headersSent){res.writeHead(503,{'Cache-Control':'private, no-store'});}res.end();}
  });
}

export function iniciarHospedagem(env=process.env) {
  if(env.RENDER_SERVICE_NAME!==NOME || !env.PORT ||
    Object.keys(env).some(k=>/MERCADO.?PAGO|^MP_(ACCESS|TOKEN)|^DATABASE_URL$|^POSTGRES|^PG(HOST|USER|PASSWORD|DATABASE)|^REDIS_URL$|GOOGLE.*(CLIENT|SECRET)|^RESEND/i.test(k)&&env[k])) throw Error('Ambiente isolado não confirmado; inicialização recusada.');
  // Não há adaptador de login real neste build. A sessão padrão não autentica ninguém.
  return criarPrevia({origin:'https://'+NOME+'.onrender.com'}).listen(Number(env.PORT),'0.0.0.0');
}
