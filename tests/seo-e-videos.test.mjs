import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { parseRange, serveVideo } from "../scripts/video-static.mjs";

const SITE = "https://verbovideo.com.br";

async function renderPage(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set(
    "test",
    `${pathname}-${process.pid}-${Date.now()}-${Math.random()}`,
  );
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html" },
    }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

function metaContent(html, attribute, name) {
  const pattern = new RegExp(
    `<meta(?=[^>]*\\b${attribute}=["']${name}["'])[^>]*\\bcontent=["']([^"']*)["']`,
    "i",
  );
  return pattern.exec(html)?.[1];
}

function canonical(html) {
  return /<link(?=[^>]*\brel=["']canonical["'])[^>]*\bhref=["']([^"']*)["']/i.exec(html)?.[1];
}

test("a página inicial tem title com palavra-chave, prévia de compartilhamento e URL canônica", async () => {
  const response = await renderPage("/");
  assert.equal(response.status, 200);
  const html = await response.text();

  assert.match(html, /<title>Vídeo 3D com Mascote para Empresas \| VerboVídeo<\/title>/);
  assert.equal(canonical(html), `${SITE}/`);
  assert.equal(metaContent(html, "property", "og:image"), `${SITE}/og-image.jpg`);
  assert.equal(metaContent(html, "property", "og:url"), `${SITE}/`);
  assert.ok(metaContent(html, "property", "og:title"));
  assert.ok(metaContent(html, "property", "og:description"));
  assert.equal(metaContent(html, "name", "twitter:card"), "summary_large_image");
});

test("o rodapé e os dados estruturados apontam para o Instagram e o Facebook da VerboVídeo", async () => {
  const html = await (await renderPage("/")).text();
  const facebook = "https://www.facebook.com/profile.php?id=61579936280863";
  assert.ok(html.includes(`href="${facebook.replace("&", "&amp;")}"`), "link do Facebook no rodapé");
  const blocoJson = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
  const empresa = JSON.parse(blocoJson)["@graph"].find((item) => item["@type"] === "ProfessionalService");
  assert.deepEqual(empresa.sameAs, ["https://www.instagram.com/verbovideo/", facebook]);
});

test("a página inicial tem a verificação do Google Search Console", async () => {
  const html = await (await renderPage("/")).text();
  assert.equal(
    metaContent(html, "name", "google-site-verification"),
    "fawhIsznvCxCzzliaE2ikOfuG5NJoRuJo5NsoiVCzlA",
  );
});

test("não pré-carrega fontes que não existem no servidor", async () => {
  const html = await (await renderPage("/")).text();
  assert.doesNotMatch(html, /\.vinext\/fonts\//);
  assert.doesNotMatch(html, /\/workspace\/sites\//);
});

test("a página inicial publica dados estruturados válidos (empresa, ofertas e FAQ)", async () => {
  const html = await (await renderPage("/")).text();
  const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(match, "bloco JSON-LD ausente");
  const data = JSON.parse(match[1]);
  const tipos = data["@graph"].map((item) => item["@type"]);
  assert.deepEqual(tipos, ["ProfessionalService", "WebSite", "FAQPage"]);

  const [empresa, , faq] = data["@graph"];
  assert.equal(empresa.name, "VerboVídeo");
  assert.equal(empresa.address.addressLocality, "João Pessoa");
  assert.equal(empresa.telephone, "+55 83 99332-5369");
  assert.deepEqual(
    empresa.makesOffer.map((oferta) => oferta.price),
    ["157.00", "257.00", "100.00", "297.00", "397.00"],
  );
  assert.ok(faq.mainEntity.length >= 5);
  for (const pergunta of faq.mainEntity) {
    assert.ok(pergunta.name && pergunta.acceptedAnswer.text);
  }
});

test("as miniaturas do portfólio têm texto alternativo (as cópias do carrossel não)", async () => {
  const html = await (await renderPage("/")).text();
  assert.match(
    html,
    /<img src="\/assets\/posters\/turismo-excursoes-3d\.jpg" alt="Animação 3D cinematográfica – Excursões que começam no vídeo"/,
  );
  const comAlt = html.match(/<img src="\/assets\/posters\/[^"]+" alt="[^"]+"/g) ?? [];
  assert.ok(comAlt.length >= 29, `esperava 29 miniaturas com alt, achei ${comAlt.length}`);
});

test("cada página declara a própria URL canônica", async () => {
  for (const pagina of ["/privacidade", "/video-publicitario", "/oferta", "/turismo"]) {
    const html = await (await renderPage(pagina)).text();
    assert.equal(canonical(html), `${SITE}${pagina}`, pagina);
  }
});

test("a página de anúncios e a landing mostram a imagem de prévia com endereço completo", async () => {
  for (const pagina of ["/oferta", "/video-publicitario", "/turismo"]) {
    const html = await (await renderPage(pagina)).text();
    assert.match(metaContent(html, "property", "og:image") ?? "", /^https:\/\/verbovideo\.com\.br\//, pagina);
  }
});

test("endereço inexistente mostra a página 404 da marca, com status 404", async () => {
  const response = await renderPage("/pagina-que-nao-existe");
  assert.equal(response.status, 404);
  const html = await response.text();
  assert.match(html, /Esta página não existe ou mudou de endereço\./);
  assert.match(html, /wa\.me\/5583993325369/);
});

test("robots.txt e sitemap.xml saem como texto/XML e apontam para o domínio oficial", async () => {
  const [robotsResponse, sitemapResponse] = await Promise.all([
    renderPage("/robots.txt"),
    renderPage("/sitemap.xml"),
  ]);
  assert.equal(robotsResponse.status, 200);
  assert.match(robotsResponse.headers.get("content-type") ?? "", /^text\/plain/);
  assert.equal(sitemapResponse.status, 200);
  assert.match(sitemapResponse.headers.get("content-type") ?? "", /^application\/xml/);
  const [robots, sitemap] = await Promise.all([
    robotsResponse.text(),
    sitemapResponse.text(),
  ]);
  assert.match(robots, /^Sitemap: https:\/\/verbovideo\.com\.br\/sitemap\.xml$/m);
  assert.match(sitemap, /<loc>https:\/\/verbovideo\.com\.br\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/verbovideo\.com\.br\/turismo<\/loc>/);
  assert.doesNotMatch(sitemap, /\/oferta|\/pagamento/);
});

test("a página de turismo mostra todos os vídeos de turismo, preços do catálogo e FAQ do setor", async () => {
  const response = await renderPage("/turismo");
  assert.equal(response.status, 200);
  const html = await response.text();

  assert.match(html, /<title>Vídeo com Mascote 3D para Agências de Turismo \| VerboVídeo<\/title>/);
  assert.match(html, /<h1[^>]*>Vídeo com mascote 3D para agências de viagem, excursões e passeios<\/h1>/);
  assert.doesNotMatch(metaContent(html, "name", "robots") ?? "", /noindex/);

  const fonte = await readFile(new URL("../app/vitrine.tsx", import.meta.url), "utf8");
  const totalDeTurismo = (fonte.match(/category: "Turismo"/g) ?? []).length;
  assert.ok(totalDeTurismo >= 10, "o portfólio deveria ter vídeos de turismo");
  const cards = html.match(/aria-label="Assistir ao vídeo [^"]+"/g) ?? [];
  assert.equal(cards.length, totalDeTurismo);
  // O portfólio do site é só uma amostra: a página não pode sugerir que são só esses vídeos.
  assert.match(html, /Centenas de vídeos entregues/);
  assert.match(html, /amostra das centenas de vídeos/);
  assert.doesNotMatch(html, new RegExp(`${totalDeTurismo} vídeos de turismo`));

  for (const preco of ["R$\u00a0157", "R$\u00a0257", "R$\u00a0100"]) {
    assert.ok(html.includes(preco), `preço ${preco} na página`);
  }
  assert.match(html, /wa\.me\/5583993325369\?text=[^"]*turismo/i);

  const blocoJson = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
  assert.ok(blocoJson, "dados estruturados presentes");
  const tipos = JSON.parse(blocoJson)["@graph"].map((item) => item["@type"]);
  assert.deepEqual(tipos, ["Service", "FAQPage", "BreadcrumbList"]);
});

test("a página inicial leva à página de turismo", async () => {
  const html = await (await renderPage("/")).text();
  assert.match(html, /<a[^>]*href="\/turismo"/);
});

test("parseRange entende os formatos de Range usados pelos navegadores", () => {
  assert.deepEqual(parseRange("bytes=0-1", 100), { start: 0, end: 1 });
  assert.deepEqual(parseRange("bytes=10-", 100), { start: 10, end: 99 });
  assert.deepEqual(parseRange("bytes=-20", 100), { start: 80, end: 99 });
  assert.deepEqual(parseRange("bytes=90-500", 100), { start: 90, end: 99 });
  assert.equal(parseRange("bytes=100-", 100), "invalido");
  assert.equal(parseRange("bytes=5-1", 100), "invalido");
  assert.equal(parseRange("bytes=0-1,5-9", 100), null);
  assert.equal(parseRange(undefined, 100), null);
});

test("os vídeos saem como video/mp4 e por partes (206), como o Safari do iPhone exige", async (t) => {
  const pasta = await mkdtemp(path.join(tmpdir(), "verbovideo-videos-"));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  await mkdir(path.join(pasta, "assets", "videos"), { recursive: true });
  const conteudo = Buffer.from("0123456789abcdefghij");
  await writeFile(path.join(pasta, "assets", "videos", "teste.mp4"), conteudo);
  await writeFile(path.join(pasta, "fora.mp4"), conteudo);

  const server = createServer((req, res) => {
    if (!serveVideo(req, res, pasta)) {
      res.writeHead(418);
      res.end("vinext");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const parcial = await fetch(`${base}/assets/videos/teste.mp4`, {
    headers: { Range: "bytes=0-9" },
  });
  assert.equal(parcial.status, 206);
  assert.equal(parcial.headers.get("content-type"), "video/mp4");
  assert.equal(parcial.headers.get("accept-ranges"), "bytes");
  assert.equal(parcial.headers.get("content-range"), "bytes 0-9/20");
  assert.equal(await parcial.text(), "0123456789");

  const inteiro = await fetch(`${base}/assets/videos/teste.mp4`);
  assert.equal(inteiro.status, 200);
  assert.equal(inteiro.headers.get("content-length"), "20");
  assert.equal(inteiro.headers.get("accept-ranges"), "bytes");
  await inteiro.arrayBuffer();

  const foraDoArquivo = await fetch(`${base}/assets/videos/teste.mp4`, {
    headers: { Range: "bytes=50-" },
  });
  assert.equal(foraDoArquivo.status, 416);
  assert.equal(foraDoArquivo.headers.get("content-range"), "bytes */20");

  // Fora de /assets/, outros tipos de arquivo e tentativas de sair da pasta ficam com o vinext.
  for (const caminho of [
    "/fora.mp4",
    "/assets/videos/teste.jpg",
    "/assets/%2e%2e/%2e%2e/etc/passwd.mp4",
    "/assets/videos/nao-existe.mp4",
  ]) {
    const resposta = await fetch(base + caminho);
    assert.equal(resposta.status, 418, caminho);
    await resposta.text();
  }
});
