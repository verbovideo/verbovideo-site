import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import {
  COOKIES_ACEITO,
  COOKIES_RECUSADO,
  COOKIES_STORAGE_KEY,
  createConsentLoaderScript,
} from "../app/consentimento-cookies.js";

async function renderPage(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${pathname}-${process.pid}-${Date.now()}-${Math.random()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${pathname}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

/** Roda o script de consentimento num navegador de mentira. */
function rodarConsentimento(escolhaSalva = null) {
  const armazenado = new Map(escolhaSalva ? [[COOKIES_STORAGE_KEY, escolhaSalva]] : []);
  const executados = [];
  const eventos = [];
  let recarregou = false;
  const bloqueados = ["ga", "openai", "meta"].map((nome) => ({ text: `/* ${nome} */` }));
  const document = {
    querySelectorAll(seletor) {
      assert.equal(seletor, 'script[type="text/plain"][data-cookies="marketing"]');
      return bloqueados;
    },
    createElement(tag) {
      assert.equal(tag, "script");
      return {};
    },
    head: {
      appendChild(script) {
        executados.push(script.text);
      },
    },
  };
  const window = {
    localStorage: {
      getItem: (chave) => armazenado.get(chave) ?? null,
      setItem: (chave, valor) => armazenado.set(chave, valor),
    },
    location: { reload: () => (recarregou = true) },
    dispatchEvent: (evento) => eventos.push(evento.type),
  };
  vm.runInNewContext(createConsentLoaderScript(), {
    window,
    document,
    Event: class {
      constructor(type) {
        this.type = type;
      }
    },
  });
  return {
    window,
    executados,
    eventos,
    armazenado,
    recarregou: () => recarregou,
  };
}

test("sem escolha, nenhum medidor é ligado", () => {
  const { window, executados } = rodarConsentimento();
  assert.deepEqual(executados, []);
  assert.equal(window.verbovideoCookies.escolha(), null);
});

test("ao aceitar, liga os três medidores uma vez só e guarda a escolha", () => {
  const { window, executados, armazenado } = rodarConsentimento();
  window.verbovideoCookies.aceitar();
  window.verbovideoCookies.aceitar();
  assert.deepEqual(executados, ["/* ga */", "/* openai */", "/* meta */"]);
  assert.equal(armazenado.get(COOKIES_STORAGE_KEY), COOKIES_ACEITO);
});

test("quem já aceitou antes tem os medidores ligados ao abrir a página", () => {
  const { executados } = rodarConsentimento(COOKIES_ACEITO);
  assert.equal(executados.length, 3);
});

test("quem recusou continua sem medidores; recusar depois de aceitar recarrega a página", () => {
  const recusou = rodarConsentimento(COOKIES_RECUSADO);
  assert.deepEqual(recusou.executados, []);

  const mudou = rodarConsentimento(COOKIES_ACEITO);
  mudou.window.verbovideoCookies.recusar();
  assert.equal(mudou.armazenado.get(COOKIES_STORAGE_KEY), COOKIES_RECUSADO);
  assert.equal(mudou.recarregou(), true);
});

test("o botão de preferências reabre o aviso", () => {
  const { window, eventos } = rodarConsentimento(COOKIES_ACEITO);
  window.verbovideoCookies.abrir();
  assert.deepEqual(eventos, ["verbovideo:cookies"]);
});

test("as páginas trazem os medidores bloqueados e o consentimento logo depois deles", async () => {
  for (const pagina of ["/", "/turismo", "/oferta", "/privacidade"]) {
    const html = await (await renderPage(pagina)).text();
    const cabecalho = html.slice(0, html.indexOf("</head>"));
    const ids = ["google-analytics-measurement", "openai-ads-measurement-pixel", "meta-pixel-base-code"];
    for (const id of ids) {
      const tag = new RegExp(`<script[^>]*id="${id}"[^>]*>`).exec(cabecalho)?.[0];
      assert.ok(tag, `${pagina}: ${id} presente`);
      assert.match(tag, /type="text\/plain"/, `${pagina}: ${id} bloqueado`);
      assert.match(tag, /data-cookies="marketing"/);
    }
    const consentimento = cabecalho.indexOf('id="cookies-consentimento"');
    assert.ok(consentimento > 0, `${pagina}: script de consentimento presente`);
    for (const id of ids) {
      assert.ok(cabecalho.indexOf(`id="${id}"`) < consentimento, `${pagina}: ${id} antes do consentimento`);
    }
    assert.doesNotMatch(
      /<script[^>]*id="cookies-consentimento"[^>]*>/.exec(cabecalho)[0],
      /type=/,
      "o script de consentimento precisa rodar",
    );
  }
});

test("a política de privacidade explica o aviso e oferece mudar a escolha", async () => {
  const html = await (await renderPage("/privacidade")).text();
  assert.match(html, /só são ligadas se você clicar em/);
  assert.match(html, />Preferências de cookies</);
});
