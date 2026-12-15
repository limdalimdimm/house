import { getStore } from "@netlify/blobs";
import { json, checkAuth, sanitize } from "../lib/common.mjs";

export const config = { path: "/api/products" };

export default async (req) => {
  const store = getStore("limdim");

  if (req.method === "GET") {
    const data = await store.get("catalog", { type: "json" });
    if (!data) return json({ products: null });
    return json(data);
  }

  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const denied = await checkAuth(req);
  if (denied) return denied;

  let body;
  try { body = await req.json(); } catch (_) { return json({ error: "bad_json", message: "Dữ liệu gửi lên bị lỗi." }, 400); }

  if (body && body.action === "login") return json({ ok: true });

  if (body && body.action === "undo") {
    const prev = await store.get("catalog-prev", { type: "json" });
    if (!prev) return json({ error: "no_prev", message: "Chưa có bản lưu trước đó để hoàn tác." }, 404);
    const cur = await store.get("catalog", { type: "json" });
    await store.setJSON("catalog", { ...prev, updated: new Date().toISOString() });
    if (cur) await store.setJSON("catalog-prev", cur); else await store.delete("catalog-prev");
    return json({ ok: true, data: await store.get("catalog", { type: "json" }) });
  }

  if (body && body.action === "reset") {
    const cur = await store.get("catalog", { type: "json" });
    if (cur) await store.setJSON("catalog-prev", cur);
    await store.delete("catalog");
    return json({ ok: true });
  }

  let clean;
  try { clean = sanitize(body); } catch (e) { return json({ error: "invalid", message: e.message }, 400); }
  const cur = await store.get("catalog", { type: "json" });
  if (cur) await store.setJSON("catalog-prev", cur);
  const data = { ...clean, updated: new Date().toISOString() };
  await store.setJSON("catalog", data);
  return json({ ok: true, updated: data.updated });
};
