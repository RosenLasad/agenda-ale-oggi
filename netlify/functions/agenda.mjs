import { getStore } from "@netlify/blobs";

function safeKey(s) {
  return String(s || "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

export default async (req, context) => {
  // Identity: se non sei loggato, fuori.
  const user = context?.clientContext?.user;
  if (!user) return new Response("Unauthorized", { status: 401 });

  const store = getStore({ name: "agenda-ale", consistency: "strong" });
  const who = safeKey(user.sub || user.email || "user");
  const KEY = `state-v1-${who}`;

  try {
    if (req.method === "GET") {
      const data = await store.get(KEY, { type: "json" });
      return new Response(JSON.stringify({ data: data ?? null }), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8" }
      });
    }

    if (req.method === "PUT") {
      const payload = await req.json();
      await store.setJSON(KEY, payload);
      // Dice alla scheduled function quale chiave contiene lo stato “live”
      await store.setJSON("owner-meta", { key: KEY, updatedAtUTC: new Date().toISOString() });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json; charset=utf-8" }
      });
    }

    return new Response("Method Not Allowed", { status: 405 });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: String(err?.message || err) }),
      { status: 500, headers: { "content-type": "application/json; charset=utf-8" } }
    );
  }
};
