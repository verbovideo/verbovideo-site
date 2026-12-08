// Entrega de vídeos (.mp4/.webm) com o tipo certo e suporte a pedidos por partes.
//
// O servidor de produção do vinext (0.0.50) entrega .mp4 como
// "application/octet-stream" e sempre o arquivo inteiro (sem "Range"). O Safari
// do iPhone exige respostas 206 por partes para tocar vídeo, então os vídeos do
// portfólio podiam não tocar no iPhone. Esta função atende só os vídeos dentro
// de /assets/ e deixa todo o resto para o vinext.

import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream";

export const VIDEO_CONTENT_TYPES = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
};

// Os nomes dos vídeos não têm hash; se um vídeo for trocado mantendo o nome,
// os navegadores pegam a versão nova em no máximo 7 dias.
const CACHE_CONTROL = "public, max-age=604800";

/**
 * Lê o cabeçalho Range ("bytes=início-fim", "bytes=início-" ou "bytes=-sufixo").
 * Devolve { start, end }, "invalido" (responder 416) ou null (ignorar e mandar tudo).
 */
export function parseRange(header, size) {
  if (typeof header !== "string") return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match) return null; // vários intervalos ou formato desconhecido: manda o arquivo inteiro
  const [, inicio, fim] = match;
  if (inicio === "" && fim === "") return null;

  let start;
  let end;
  if (inicio === "") {
    const sufixo = Number(fim);
    if (sufixo === 0) return "invalido";
    start = Math.max(size - sufixo, 0);
    end = size - 1;
  } else {
    start = Number(inicio);
    end = fim === "" ? size - 1 : Math.min(Number(fim), size - 1);
  }
  if (start >= size || start > end) return "invalido";
  return { start, end };
}

/**
 * Atende o pedido se for um vídeo dentro de /assets/ em `clientDir`.
 * Devolve true se respondeu, false para deixar o vinext cuidar.
 */
export function serveVideo(req, res, clientDir) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;

  const pathname = (req.url ?? "/").split("?")[0];
  if (!pathname.startsWith("/assets/")) return false;

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  const contentType = VIDEO_CONTENT_TYPES[path.extname(decoded).toLowerCase()];
  if (!contentType) return false;

  const root = path.resolve(clientDir);
  const file = path.resolve(root, "." + decoded);
  if (!file.startsWith(root + path.sep)) return false;

  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;

  const size = stat.size;
  const etag = `W/"${size}-${Math.floor(stat.mtimeMs / 1000)}"`;
  const baseHeaders = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": CACHE_CONTROL,
    ETag: etag,
    "Last-Modified": stat.mtime.toUTCString(),
  };

  const range = req.headers.range ? parseRange(req.headers.range, size) : null;

  if (!range && req.headers["if-none-match"] === etag) {
    res.writeHead(304, baseHeaders);
    res.end();
    return true;
  }

  if (range === "invalido") {
    res.writeHead(416, { ...baseHeaders, "Content-Range": `bytes */${size}` });
    res.end();
    return true;
  }

  const status = range ? 206 : 200;
  const start = range ? range.start : 0;
  const end = range ? range.end : size - 1;
  const headers = { ...baseHeaders, "Content-Length": String(end - start + 1) };
  if (range) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;

  res.writeHead(status, headers);
  if (req.method === "HEAD" || size === 0) {
    res.end();
    return true;
  }
  pipeline(fs.createReadStream(file, { start, end }), res, (err) => {
    if (err && !res.destroyed) res.destroy(err);
  });
  return true;
}
