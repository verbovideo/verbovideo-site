// Production only when explicitly configured. Store order metadata, never customer contacts.
import { DatabaseSync } from 'node:sqlite';
import { isAbsolute } from 'node:path';
import { timingSafeEqual } from 'node:crypto';

const orders = /^ORD[A-Z0-9]{10,40}$/;
const refs = /^VV-\d{8}-[0-9A-F]{8}$/;
const DAY = 86_400_000;
let db;
export function avisosHabilitados() {
  return Boolean(process.env.AVISOS_PEDIDOS_DB && isAbsolute(process.env.AVISOS_PEDIDOS_DB));
}
function obterBanco() {
  if (!avisosHabilitados()) return null;
  if (db) return db;
  const novo = new DatabaseSync(process.env.AVISOS_PEDIDOS_DB);
  novo.exec(`PRAGMA busy_timeout = 2000; PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS avisos_pedidos (
      id TEXT PRIMARY KEY, referencia TEXT UNIQUE NOT NULL, pacote TEXT NOT NULL,
      centavos INTEGER NOT NULL, criado INTEGER NOT NULL, aprovado INTEGER, finalizado INTEGER,
      checado INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS avisos_email (
      id TEXT NOT NULL REFERENCES avisos_pedidos(id) ON DELETE CASCADE, tipo TEXT NOT NULL,
      criado INTEGER NOT NULL, tentativa INTEGER NOT NULL DEFAULT 0, enviado INTEGER,
      PRIMARY KEY (id, tipo)
    );`);
  db = novo;
  return db;
}
export function registrarNovoPedido({ id, referencia, pacote, centavos }, agora = Date.now()) {
  if (!orders.test(id) || id.startsWith('ORDTST') || !refs.test(referencia) ||
      typeof pacote !== 'string' || !Number.isSafeInteger(centavos) || centavos <= 0) return;
  const sql = obterBanco();
  if (!sql) return;
  sql.exec('BEGIN IMMEDIATE');
  try {
    const {changes} = sql.prepare('INSERT OR IGNORE INTO avisos_pedidos (id,referencia,pacote,centavos,criado) VALUES (?,?,?,?,?)')
      .run(id, referencia, pacote.slice(0, 120), centavos, agora);
    if (changes) sql.prepare("INSERT INTO avisos_email (id,tipo,criado) VALUES (?,'novo',?)").run(id, agora);
    sql.exec('COMMIT');
  } catch (error) { sql.exec('ROLLBACK'); throw error; }
}
export function confirmaPagamento(pedido, dados) {
  return dados.id === pedido.id && dados.external_reference === pedido.referencia &&
    (!dados.currency || dados.currency === 'BRL') &&
    dados.status === 'processed' && dados.status_detail === 'accredited' &&
    Math.round(Number(dados.total_amount) * 100) === pedido.centavos &&
    Math.round(Number(dados.total_paid_amount) * 100) === pedido.centavos;
}
function registrarConsulta(sql, pedido, dados, agora) {
  if (dados?.id !== pedido.id || dados.external_reference !== pedido.referencia) return;
  if (confirmaPagamento(pedido, dados)) {
    sql.exec('BEGIN IMMEDIATE');
    try {
      const {changes} = sql.prepare('UPDATE avisos_pedidos SET aprovado=?, finalizado=? WHERE id=? AND aprovado IS NULL').run(agora, agora, pedido.id);
      if (changes) sql.prepare("INSERT OR IGNORE INTO avisos_email (id,tipo,criado) VALUES (?,'aprovado',?)").run(pedido.id, agora);
      sql.exec('COMMIT');
    } catch (error) { sql.exec('ROLLBACK'); throw error; }
  } else if (['failed','canceled','expired','refunded','charged_back'].includes(dados.status)) {
    sql.prepare('UPDATE avisos_pedidos SET finalizado=? WHERE id=? AND aprovado IS NULL').run(agora, pedido.id);
  }
}
const reais = centavos => new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL'}).format(centavos / 100);
const rotulo = tipo => tipo === 'aprovado' ? 'Pagamento aprovado' : 'Novo pedido · aguardando pagamento';
async function enviarAvisos(sql, transporte, agora) {
  const fila = sql.prepare(`SELECT e.id,e.tipo,p.referencia,p.pacote,p.centavos
    FROM avisos_email e JOIN avisos_pedidos p ON p.id=e.id
    WHERE e.enviado IS NULL AND (e.tentativa=0 OR (e.tentativa<? AND e.tentativa>?))
    AND (e.tipo='novo' OR NOT EXISTS (SELECT 1 FROM avisos_email a WHERE a.id=e.id AND a.tipo='novo' AND a.enviado IS NULL AND (a.tentativa=0 OR a.tentativa>?)))
    ORDER BY e.criado, e.tipo DESC LIMIT 10`).all(agora-60_000, agora-23*DAY/24, agora-23*DAY/24);
  for (const item of fila) {
    sql.prepare('UPDATE avisos_email SET tentativa=? WHERE id=? AND tipo=? AND tentativa=0').run(agora, item.id, item.tipo);
    // The first attempt timestamp is retained, so retries never outlive provider idempotency.
    try {
      if (await transporte(item)) sql.prepare('UPDATE avisos_email SET enviado=? WHERE id=? AND tipo=?').run(Date.now(), item.id, item.tipo);
    } catch { console.warn('[avisos-pedidos] envio indisponível; reprocessamento pendente'); }
  }
}
async function consultar(id) {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) return null;
  const resposta = await fetch(`https://api.mercadopago.com/v1/orders/${id}`, {
    headers: {Authorization: `Bearer ${token}`}, signal: AbortSignal.timeout(4000),
  });
  return resposta.ok ? resposta.json() : null;
}
async function enviar(item) {
  const chave = process.env.AVISOS_RESEND_API_KEY, from = process.env.AVISOS_EMAIL_DE, to = process.env.AVISOS_EMAIL_PARA;
  if (!chave || !from || !to) return false;
  const resposta = await fetch('https://api.resend.com/emails', {
    method:'POST', signal:AbortSignal.timeout(5000),
    headers:{Authorization:`Bearer ${chave}`, 'Content-Type':'application/json', 'Idempotency-Key':`verbo-${item.id}-${item.tipo}`},
    body:JSON.stringify({from,to:[to],subject:`VerboVídeo: ${rotulo(item.tipo)}`,text:`${item.referencia}\n${item.pacote}\n${reais(item.centavos)}\nEste aviso não contém dados do cliente.`}),
  });
  return resposta.ok;
}

export async function processarAvisos({consultarPedido=consultar, transporte=enviar, agora=Date.now()} = {}) {
  const sql = obterBanco();
  if (!sql) return;
  const pendentes = sql.prepare('SELECT id,referencia,centavos FROM avisos_pedidos WHERE finalizado IS NULL AND criado>? ORDER BY checado,criado LIMIT 16').all(agora-45*DAY);
  await Promise.all(pendentes.map(async pedido => {
    sql.prepare('UPDATE avisos_pedidos SET checado=? WHERE id=?').run(agora,pedido.id);
    try { registrarConsulta(sql, pedido, await consultarPedido(pedido.id), agora); }
    catch { console.warn('[avisos-pedidos] consulta pendente; nova tentativa no próximo ciclo'); }
  }));
  await enviarAvisos(sql, transporte, agora);
}
export function iniciarAvisos() {
  if (!avisosHabilitados()) return;
  let ocupado = false;
  const ciclo = async () => {
    if (ocupado) return;
    ocupado = true;
    try { await processarAvisos(); }
    catch { console.warn('[avisos-pedidos] armazenamento indisponível'); }
    finally { ocupado = false; }
  };
  setInterval(ciclo, 60_000).unref();
  void ciclo();
}
function coincide(a,b) {
  const aa=Buffer.from(a), bb=Buffer.from(b);
  return aa.length===bb.length && timingSafeEqual(aa,bb);
}
const escapar = t => String(t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function atenderPainel(req,res) {
  if (req.url?.split('?')[0] !== '/painel-pedidos') return false;
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  const senha=process.env.AVISOS_PAINEL_SENHA;
  if (!avisosHabilitados() || !senha || senha.length < 24) { res.writeHead(404); res.end(); return true; }
  if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405,{Allow:'GET, HEAD'}); res.end(); return true; }
  const esperado='Basic '+Buffer.from('carla:'+senha).toString('base64');
  if (!coincide(req.headers.authorization ?? '',esperado)) {
    res.writeHead(401,{'WWW-Authenticate':'Basic realm="VerboVideo", charset="UTF-8"'}); res.end(); return true;
  }
  try {
    const itens=obterBanco().prepare('SELECT referencia,pacote,centavos,criado,aprovado,finalizado FROM avisos_pedidos ORDER BY criado DESC LIMIT 50').all();
    const data=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Fortaleza'});
    const linhas=itens.map(p=>`<li><strong>${escapar(p.pacote)}</strong> · ${escapar(reais(p.centavos))}<br>${escapar(p.referencia)} · ${data.format(p.criado)}<br>${p.aprovado?'Pagamento aprovado em '+data.format(p.aprovado):p.finalizado?'Pagamento não concluído':rotulo('novo')}</li>`).join('');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end(req.method === 'HEAD' ? undefined : `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="60"><title>Avisos de pedidos | VerboVídeo</title><style>body{font:1rem system-ui;max-width:45rem;margin:auto;padding:1.5rem;color:#18253b;background:#f3f6fa}ul{padding:0;list-style:none}li{background:white;margin:.8rem 0;padding:1rem;border-radius:.65rem;line-height:1.6}</style><main><h1>🔔 Avisos de pedidos</h1><p>Pedidos e pagamentos são avisos diferentes. O painel se atualiza a cada minuto.</p>${linhas?'<ul>'+linhas+'</ul>':'<p>Nenhum pedido registrado neste painel ainda.</p>'}</main></html>`);
  } catch { res.writeHead(503); res.end(); }
  return true;
}
