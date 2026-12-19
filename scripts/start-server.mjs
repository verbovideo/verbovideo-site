// Inicia o site em produção (Render): é o mesmo `vinext start`, com uma camada
// na frente que entrega os vídeos com o tipo certo e por partes (veja
// video-static.mjs). Todo o resto continua sendo atendido pelo vinext.
//
// Uso: node scripts/start-server.mjs [--port 3000] [--hostname 0.0.0.0]

import path from "node:path";
import { startProdServer } from "vinext/server/prod-server";
import { atenderPainel, iniciarAvisos } from "../lib/avisos-pedidos.mjs";
import { serveVideo } from "./video-static.mjs";

function argumento(nome) {
  const indice = process.argv.indexOf(nome);
  return indice >= 0 ? process.argv[indice + 1] : undefined;
}

const port = Number(argumento("--port") ?? process.env.PORT ?? 3000);
const host = argumento("--hostname") ?? argumento("--host") ?? "0.0.0.0";
const outDir = path.resolve("dist");
const clientDir = path.join(outDir, "client");

const { server } = await startProdServer({ port, host, outDir });

// Coloca a entrega de vídeos antes do vinext, mantendo o atendimento original.
const atendimentosDoVinext = server.listeners("request");
server.removeAllListeners("request");
server.on("request", (req, res) => {
  try {
    if (atenderPainel(req,res)) return;
    if (serveVideo(req, res, clientDir)) return;
  } catch (error) {
    console.error("[verbovideo] Falha ao entregar vídeo:", error);
  }
  for (const atender of atendimentosDoVinext) atender.call(server, req, res);
});

iniciarAvisos();
