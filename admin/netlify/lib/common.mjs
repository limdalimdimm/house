import { createHash, timingSafeEqual } from "node:crypto";

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const env = (k) => {
  try { if (typeof Netlify !== "undefined" && Netlify.env) { const v = Netlify.env.get(k); if (v) return v; } } catch (_) {}
  return process.env[k] || "";
};

const sha = (s) => createHash("sha256").update(String(s)).digest();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Trả về null nếu mật khẩu đúng, ngược lại trả về Response lỗi. */
export async function checkAuth(req) {
  const real = env("ADMIN_PASSWORD");
  if (!real) return json({ error: "not_configured", message: "Chưa đặt ADMIN_PASSWORD trong Netlify (Site configuration → Environment variables)." }, 503);
  const given = req.headers.get("x-admin-password") || "";
  const ok = given.length > 0 && timingSafeEqual(sha(given), sha(real));
  if (!ok) { await sleep(800); return json({ error: "unauthorized", message: "Sai mật khẩu." }, 401); }
  return null;
}

const str = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
const money = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 && n < 1e6 ? Math.round(n * 100) / 100 : null; };
const urlOk = (v) => (/^(https?:\/\/|\/api\/img\/|images\/|assets\/)/i.test(v) ? v : "");
const hex = (v) => (/^#[0-9a-f]{3,8}$/i.test(String(v || "")) ? String(v) : "#f6c6d2");

export function sanitize(body) {
  if (!body || !Array.isArray(body.products)) throw new Error("Dữ liệu sản phẩm không hợp lệ.");
  if (body.products.length > 400) throw new Error("Tối đa 400 sản phẩm.");

  const cats = (Array.isArray(body.cats) ? body.cats : []).slice(0, 30).map((c) => ({
    k: str(c.k, 8).toUpperCase(), vi: str(c.vi, 80), en: str(c.en, 80), lb: str(c.lb, 40),
    dvi: str(c.dvi, 240), den: str(c.den, 240),
  })).filter((c) => c.k && c.vi);
  const catKeys = new Set(cats.map((c) => c.k));
  if (new Set(cats.map((c) => c.k)).size !== cats.length) throw new Error("Mã danh mục bị trùng nhau.");

  const seen = new Set();
  const products = body.products.map((p, i) => {
    const name = str(p.name, 120);
    if (!name) throw new Error("Sản phẩm số " + (i + 1) + " chưa có tên.");
    if (seen.has(name.toLowerCase())) throw new Error("Tên sản phẩm bị trùng: " + name);
    seen.add(name.toLowerCase());
    const cat = str(p.cat, 8).toUpperCase();
    if (catKeys.size && !catKeys.has(cat)) throw new Error("Sản phẩm \"" + name + "\" chưa chọn danh mục hợp lệ.");
    const prices = (Array.isArray(p.prices) ? p.prices : []).slice(0, 2).map(money).filter((x) => x !== null);
    const flag = p.flag === "best" || p.flag === "soldout" ? p.flag : "";
    let variant = null;
    if (p.variant && Array.isArray(p.variant.opts) && p.variant.opts.length) {
      const k = ["size", "color", "custom"].includes(p.variant.k) ? p.variant.k : "custom";
      variant = { k, n: str(p.variant.n, 40), opts: p.variant.opts.slice(0, 12).map((o) => {
        const r = { n: str(o.n, 40) }; const pr = money(o.p); if (pr) r.p = pr; if (o.h) r.h = hex(o.h); return r;
      }).filter((o) => o.n) };
      if (!variant.opts.length) variant = null;
    }
    return {
      name, cat, prices, flag,
      dv: str(p.dv, 300), de: str(p.de, 300), nv: str(p.nv, 300), ne: str(p.ne, 300),
      img: urlOk(str(p.img, 600)),
      extras: (Array.isArray(p.extras) ? p.extras : []).slice(0, 12).map((x) => urlOk(str(x, 600))).filter(Boolean),
      cols: (Array.isArray(p.cols) ? p.cols : []).slice(0, 12).map((c) => [str(c && c[0], 40), str(c && (c[1] || c[0]), 40), hex(c && c[2])]).filter((c) => c[0]),
      variant,
    };
  });
  return { products, cats };
}
