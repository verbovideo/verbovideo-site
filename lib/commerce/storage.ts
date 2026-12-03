import { randomUUID } from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError } from "./security";
export const MAX_UPLOAD = 20 * 1024 * 1024;
function client() {
  if (
    !process.env.SITE_S3_BUCKET ||
    !process.env.SITE_S3_ACCESS_KEY ||
    !process.env.SITE_S3_SECRET_KEY
  )
    throw new HttpError(503, "Armazenamento privado ainda não configurado.");
  return new S3Client({
    region: process.env.SITE_S3_REGION || "auto",
    ...(process.env.SITE_S3_ENDPOINT
      ? { endpoint: process.env.SITE_S3_ENDPOINT }
      : {}),
    credentials: {
      accessKeyId: process.env.SITE_S3_ACCESS_KEY,
      secretAccessKey: process.env.SITE_S3_SECRET_KEY,
    },
  });
}
export function validateFile(bytes: Uint8Array, mime: string) {
  if (!bytes.length || bytes.length > MAX_UPLOAD)
    throw new HttpError(400, "Cada arquivo deve ter até 20 MB.");
  const b = Buffer.from(bytes);
  const valid =
    mime === "image/png"
      ? b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : mime === "image/jpeg"
        ? b[0] === 255 && b[1] === 216 && b[2] === 255
        : mime === "video/mp4"
          ? b.length > 12 && b.toString("ascii", 4, 8) === "ftyp"
          : mime === "application/pdf"
            ? b.toString("ascii", 0, 5) === "%PDF-"
            : false;
  if (!valid)
    throw new HttpError(400, "Envie PNG, JPEG, MP4 ou PDF com formato válido.");
}
export async function upload(bytes: Uint8Array, mime: string, videoId: string) {
  validateFile(bytes, mime);
  const key = `verbovideo/${videoId}/${randomUUID()}`;
  await client().send(
    new PutObjectCommand({
      Bucket: process.env.SITE_S3_BUCKET,
      Key: key,
      Body: bytes,
      ContentType: mime,
      ContentDisposition: "attachment",
    }),
  );
  return key;
}
export async function download(key: string, name: string, inline = false) {
  return getSignedUrl(
    client(),
    new GetObjectCommand({
      Bucket: process.env.SITE_S3_BUCKET,
      Key: key,
      ResponseContentDisposition: `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(name)}`,
    }),
    { expiresIn: 60 },
  );
}
