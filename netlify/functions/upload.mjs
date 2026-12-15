import { getStore } from "@netlify/blobs";
import { randomBytes } from "node:crypto";
import { json, checkAuth } from "../lib/common.mjs";

export const config = { path: "/api/upload" };

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const denied = await checkAuth(req);
  if (denied) return denied;

  const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!TYPES[type]) return json({ error: "bad_type", message: "Chỉ nhận ảnh JPG, PNG hoặc WEBP." }, 415);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength) return json({ error: "empty", message: "File ảnh trống." }, 400);
  if (buf.byteLength > 5 * 1024 * 1024) return json({ error: "too_big", message: "Ảnh quá lớn (tối đa 5MB)." }, 413);

  const id = randomBytes(16).toString("hex");
  await getStore("limdim-img").set(id, buf, { metadata: { type, size: buf.byteLength, t: Date.now() } });
  return json({ ok: true, url: "/api/img/" + id + "." + TYPES[type] });
};
