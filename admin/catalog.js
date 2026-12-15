/* Nạp danh sách sản phẩm + danh mục.
   Thứ tự ưu tiên: (1) API của Netlify do trang /admin quản lý
                   (2) Google Sheet (nếu có điền mã trong config.js)
                   (3) dữ liệu có sẵn trong index.html
   Trang admin cũng dùng chung file này (window.LimdimData). */
(function () {
  var SHEET = (window.LIMDIM_SHEET_ID || "").trim();
  var KEY = "limdim-catalog-v2";

  function norm(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim(); }
  function txt(v) { return v == null ? "" : String(v).trim(); }
  function num(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^\d.]/g, "")); return isFinite(n) && n > 0 ? n : null; }

  /* tên file / link Drive / link trực tiếp -> địa chỉ ảnh dùng được */
  function img(v) {
    v = txt(v); if (!v) return "";
    var m = v.match(/drive\.google\.com\/file\/d\/([\w-]+)/) || v.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]+)/);
    if (m) return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1400";
    if (/^(https?:)?\/\//i.test(v) || v.charAt(0) === "/") return v;
    return v.indexOf("/") < 0 ? "images/" + v : v;
  }
  function status(v) { var t = norm(v); if (/het|sold/.test(t)) return "soldout"; if (/best|chay/.test(t)) return "best"; return ""; }
  function colors(v) {
    return txt(v).split("|").map(function (x) {
      var a = x.split(";").map(function (y) { return y.trim(); });
      if (!a[0]) return null;
      var hex = a.filter(function (y) { return /^#[0-9a-f]{3,8}$/i.test(y); })[0] || "#f6c6d2";
      var names = a.filter(function (y) { return !/^#[0-9a-f]{3,8}$/i.test(y); });
      return [names[0], names[1] || names[0], hex];
    }).filter(Boolean);
  }

  /* ---------- Google Sheet (JSONP, không vướng CORS) ---------- */
  function jsonp(id, tab) {
    return new Promise(function (resolve, reject) {
      var cb = "__sheet_" + tab + "_" + Date.now(), sc = document.createElement("script"), done = false;
      var timer = setTimeout(function () { fail(new Error("timeout")); }, 12000);
      function clean() { clearTimeout(timer); delete window[cb]; sc.remove(); }
      function fail(e) { if (done) return; done = true; clean(); reject(e); }
      window[cb] = function (r) {
        if (done) return; done = true; clean();
        if (!r || r.status !== "ok" || !r.table) return reject(new Error("bad response"));
        resolve(r.table.rows.map(function (row) { return (row.c || []).map(function (c) { return c && c.v != null ? c.v : ""; }); }));
      };
      sc.onerror = function () { fail(new Error("load")); };
      sc.src = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(id) + "/gviz/tq?tqx=out:json;responseHandler:" + cb + "&headers=1&sheet=" + tab + "&_=" + Date.now();
      document.head.appendChild(sc);
    });
  }
  function parseProducts(rows) {
    var out = [];
    rows.forEach(function (r) {
      var name = txt(r[0]);
      if (!name || norm(name) === norm("Tên sản phẩm")) return;
      out.push({ name: name, cat: txt(r[1]).toUpperCase(), prices: [num(r[2]), num(r[3])].filter(Boolean), flag: status(r[4]),
        dv: txt(r[5]), de: txt(r[6]), nv: txt(r[7]), ne: txt(r[8]), img: img(r[9]),
        extras: txt(r[10]).split("|").map(img).filter(Boolean), cols: colors(r[11]), variant: null });
    });
    return out;
  }
  function parseCats(rows) {
    var out = [];
    rows.forEach(function (r) {
      var k = txt(r[0]).toUpperCase(); if (!k || norm(r[0]) === norm("Mã danh mục")) return;
      var vi = txt(r[1]) || k;
      out.push({ k: k, vi: vi, en: txt(r[2]) || vi, lb: txt(r[3]), dvi: txt(r[4]), den: txt(r[5]) || txt(r[4]) });
    });
    return out;
  }
  function fromSheet() {
    if (!SHEET) return Promise.reject(new Error("no sheet"));
    return Promise.all([jsonp(SHEET, "SanPham"), jsonp(SHEET, "DanhMuc").catch(function () { return null; })]).then(function (res) {
      return { products: parseProducts(res[0]), cats: res[1] ? parseCats(res[1]) : null };
    });
  }

  /* ---------- API Netlify ---------- */
  function fromApi() {
    return fetch("/api/products", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("api " + r.status);
      var ct = r.headers.get("content-type") || "";
      if (ct.indexOf("json") < 0) throw new Error("not json");
      return r.json();
    }).then(function (d) {
      if (!d || !Array.isArray(d.products)) return { empty: true };
      return d;
    });
  }

  window.LimdimData = { norm: norm, img: img, fromSheet: fromSheet, fromApi: fromApi };

  /* ---------- áp dữ liệu vào trang chủ ---------- */
  if (typeof P === "undefined" || typeof renderAll === "undefined") return;

  function apply(data) {
    if (!data || !data.products || !data.products.length) return;
    try {
      if (data.cats && data.cats.length) {
        Object.keys(G.vi).forEach(function (k) { delete G.vi[k]; });
        Object.keys(G.en).forEach(function (k) { delete G.en[k]; });
        CATS.length = 0;
        data.cats.forEach(function (c) { CATS.push(c.k); G.vi[c.k] = [c.vi, c.lb, c.dvi]; G.en[c.k] = [c.en || c.vi, c.lb, c.den || c.dvi]; });
      }
      var seen = {}, first = CATS[0] || "C";
      P.length = 0;
      data.products.forEach(function (p) {
        if (seen[p.name]) return; seen[p.name] = 1;
        var cat = CATS.indexOf(p.cat) >= 0 ? p.cat : first;
        P.push([p.name, p.prices || [], p.dv || "", p.de || "", img(p.img), cat, p.nv || "", p.ne || "",
          (p.extras || []).map(img), p.cols || [], p.flag || "", p.variant || null]);
      });
      if (CAT !== "all" && CATS.indexOf(CAT) < 0) CAT = "all";
      renderAll();
    } catch (e) { console.warn("catalog apply failed", e); }
  }

  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
  if (cached && cached.data) apply(cached.data);

  function remember(src, data) {
    var s = JSON.stringify(data);
    if (!cached || cached.src !== src || JSON.stringify(cached.data) !== s) {
      apply(data);
      cached = { src: src, data: data };
      try { localStorage.setItem(KEY, JSON.stringify(cached)); } catch (e) {}
    }
  }
  function useSheet() {
    if (!SHEET) return;
    fromSheet().then(function (d) { if (d.products.length) remember("sheet", d); })
      .catch(function (e) { console.warn("Google Sheet không tải được, dùng dữ liệu có sẵn.", e); });
  }

  fromApi().then(function (d) {
    if (d.empty) {
      if (cached && cached.src === "api") { cached = null; try { localStorage.removeItem(KEY); } catch (e) {} }
      return useSheet();
    }
    if (d.products.length) remember("api", { products: d.products, cats: d.cats });
  }).catch(function () { if (!cached) useSheet(); });
})();
