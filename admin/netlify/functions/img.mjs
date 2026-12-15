import { getStore } from "@netlify/blobs";

export const config = { path: "/api/img/*" };

export default async (req) => {
  const last = new URL(req.url).pathname.split("/").pop() || "";
  const id = last.replace(/\.[a-z0-9]+$/i, "");
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response("Not found", { status: 404 });
  const r = await getStore("limdim-img").getWithMetadata(id, { type: "arrayBuffer" });
  if (!r) return new Response("Not found", { status: 404 });
  return new Response(r.data, {
    headers: {
      "content-type": (r.metadata && r.metadata.type) || "image/jpeg",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
};
