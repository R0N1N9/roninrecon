// RoninRecon shop: a Cloudflare Worker that turns a cart into a Stripe Checkout page.
//
//   POST /checkout   {site, items: [{id, option, qty}]}  ->  {url}
//   GET  /order?session_id=cs_...                       ->  {paid, downloads: [{title, url}], pending: [title]}
//   GET  /download?session_id=cs_...&id=<photo>         ->  the full-resolution file, for a paid digital line
//
// What is for sale and what it costs comes from the live site (content/shop.json and
// content/work.json), never from the browser, so a tampered cart can't change the price.
//
// Settings (wrangler.toml [vars], or Workers → Settings → Variables and secrets):
//   STRIPE_SECRET_KEY     secret, required. A restricted key with Checkout Sessions: Write is enough.
//   SITES                 comma-separated site addresses allowed to use this shop. The first is the
//                         source of truth for prices.
//   STRIPE_AUTOMATIC_TAX  optional, "true" once Stripe Tax is set up.
//   MASTERS               optional R2 bucket holding <photo-id>.jpg masters for digital orders.

const MAX_LINES = 20;
const MAX_QTY = 10;
export const DIGITAL = "digital";

export const photoId = (image) => String(image || "").split("/").pop().replace(/\.[a-z0-9]+$/i, "");
const cents = (dollars) => Math.round(Number(dollars) * 100);
const siteList = (env) => String(env.SITES || "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => (s.endsWith("/") ? s : s + "/"));

/** Everything a cart line may refer to, keyed by photo id. */
export function catalog(shop, work) {
  const photos = {};
  for (const t of Array.isArray(work) ? work : []) {
    if (!t || !t.image || t.video_url || !(t.sell_print || t.sell_digital)) continue;
    photos[photoId(t.image)] = { title: t.title || photoId(t.image), print: !!t.sell_print, digital: !!t.sell_digital };
  }
  return photos;
}

/** Validates the cart against the shop and returns the Stripe Checkout Session parameters. */
export function buildSessionParams(shop, work, body, site, { automaticTax = false } = {}) {
  if (!shop || !shop.enabled) throw new Error("The shop is closed right now.");
  const items = body && body.items;
  if (!Array.isArray(items) || items.length === 0) throw new Error("Your cart is empty.");
  if (items.length > MAX_LINES) throw new Error("Too many different items in one order.");
  const photos = catalog(shop, work);
  const currency = String(shop.currency || "usd").toLowerCase();

  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("success_url", `${site}?order={CHECKOUT_SESSION_ID}`);
  p.set("cancel_url", `${site}?cart=open`);
  if (automaticTax) p.set("automatic_tax[enabled]", "true");

  const seen = new Set();
  let physical = false;
  items.forEach((it, i) => {
    const id = String((it && it.id) || ""), option = String((it && it.option) || ""), qty = Number(it && it.qty);
    const photo = photos[id];
    if (!photo) throw new Error("A photo in your cart is no longer for sale. Please remove it and try again.");
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) throw new Error("Invalid quantity.");
    if (seen.has(id + "|" + option)) throw new Error("Duplicate item in cart.");
    seen.add(id + "|" + option);

    let label, amount;
    if (option === DIGITAL) {
      if (!photo.digital || !shop.digital || !(cents(shop.digital.price) > 0)) throw new Error(`"${photo.title}" isn't sold as a download.`);
      if (qty !== 1) throw new Error("A download can only be bought once per order.");
      label = shop.digital.label || "Digital download";
      amount = cents(shop.digital.price);
    } else {
      const size = (shop.prints || []).find((s) => s && s.id === option);
      if (!photo.print || !size || !(cents(size.price) > 0)) throw new Error(`"${photo.title}" isn't sold in that size.`);
      label = `Print, ${size.label}`;
      amount = cents(size.price);
      physical = true;
    }
    const k = `line_items[${i}]`;
    p.set(`${k}[quantity]`, String(qty));
    p.set(`${k}[price_data][currency]`, currency);
    p.set(`${k}[price_data][unit_amount]`, String(amount));
    p.set(`${k}[price_data][product_data][name]`, photo.title);
    p.set(`${k}[price_data][product_data][description]`, label);
    p.set(`${k}[price_data][product_data][metadata][photo]`, id);
    p.set(`${k}[price_data][product_data][metadata][option]`, option);
    if (automaticTax) p.set(`${k}[price_data][tax_behavior]`, "exclusive");
    // One line per item on the payment in the Stripe dashboard: what to print or send.
    const line = `${id} | ${label} x${qty}`;
    p.set(`metadata[line_${i + 1}]`, line);
    p.set(`payment_intent_data[metadata][line_${i + 1}]`, line);
  });

  // An address is only asked for when something has to be mailed.
  if (physical) {
    const ship = shop.shipping || {};
    const countries = Array.isArray(ship.countries) && ship.countries.length ? ship.countries : ["US"];
    countries.forEach((c, i) => p.set(`shipping_address_collection[allowed_countries][${i}]`, String(c).toUpperCase()));
    const r = "shipping_options[0][shipping_rate_data]";
    p.set(`${r}[type]`, "fixed_amount");
    p.set(`${r}[fixed_amount][amount]`, String(Math.max(0, cents(ship.price || 0))));
    p.set(`${r}[fixed_amount][currency]`, currency);
    p.set(`${r}[display_name]`, ship.label || "Shipping");
    if (automaticTax) p.set(`${r}[tax_behavior]`, "exclusive");
  }
  return p;
}

/** Paid digital lines of a Checkout Session (expanded with line_items.data.price.product). */
export function digitalLines(session) {
  if (!session || session.payment_status !== "paid") return [];
  const lines = (session.line_items && session.line_items.data) || [];
  return lines
    .map((l) => l.price && l.price.product)
    .filter((prod) => prod && prod.metadata && prod.metadata.option === DIGITAL && /^[A-Za-z0-9._-]+$/.test(prod.metadata.photo || ""))
    .map((prod) => ({ id: prod.metadata.photo, title: prod.name }));
}

async function stripe(env, path, body) {
  const res = await fetch("https://api.stripe.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...(body ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body,
  });
  const data = await res.json();
  if (!res.ok) { console.error("stripe error", data && data.error && data.error.message); return null; }
  return data;
}

async function paidSession(env, id) {
  if (!/^cs_[A-Za-z0-9_]+$/.test(id || "")) return null;
  return stripe(env, `checkout/sessions/${id}?expand[]=line_items.data.price.product`);
}

async function masterKey(env, id) {
  if (!env.MASTERS) return null;
  for (const ext of ["jpg", "jpeg", "tif", "tiff", "png"]) {
    if (await env.MASTERS.head(`${id}.${ext}`)) return `${id}.${ext}`;
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const sites = siteList(env);
    const origin = request.headers.get("origin");
    const allowed = sites.map((s) => new URL(s).origin);
    const cors = { "access-control-allow-origin": allowed.includes(origin) ? origin : allowed[0] || "null", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST, OPTIONS", vary: "origin" };
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...cors } });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!env.STRIPE_SECRET_KEY || !sites.length) return json({ error: "Checkout isn't set up yet." }, 503);

    if (request.method === "POST" && url.pathname === "/checkout") {
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
      const site = sites.includes(body && body.site) ? body.site : sites[0];
      const [shopRes, workRes] = await Promise.all([fetch(sites[0] + "content/shop.json", { cf: { cacheTtl: 60 } }), fetch(sites[0] + "content/work.json", { cf: { cacheTtl: 60 } })]);
      if (!shopRes.ok || !workRes.ok) return json({ error: "The shop is unavailable right now." }, 502);
      let params;
      try {
        params = buildSessionParams(await shopRes.json(), await workRes.json(), body, site, { automaticTax: env.STRIPE_AUTOMATIC_TAX === "true" });
      } catch (e) { return json({ error: e.message }, 400); }
      const session = await stripe(env, "checkout/sessions", params);
      return session ? json({ url: session.url }) : json({ error: "Payment provider error." }, 502);
    }

    if (request.method === "GET" && url.pathname === "/order") {
      const session = await paidSession(env, url.searchParams.get("session_id"));
      if (!session) return json({ error: "Order not found." }, 404);
      const downloads = [], pending = [];
      for (const d of digitalLines(session)) {
        if (await masterKey(env, d.id)) downloads.push({ title: d.title, url: `${url.origin}/download?session_id=${session.id}&id=${encodeURIComponent(d.id)}` });
        else pending.push(d.title);
      }
      return json({ paid: session.payment_status === "paid", downloads, pending });
    }

    if (request.method === "GET" && url.pathname === "/download") {
      const session = await paidSession(env, url.searchParams.get("session_id"));
      const id = url.searchParams.get("id");
      if (!session || !digitalLines(session).some((d) => d.id === id)) return new Response("Not found", { status: 404 });
      const key = await masterKey(env, id);
      const file = key && (await env.MASTERS.get(key));
      if (!file) return new Response("This file isn't ready yet. It will be emailed to you.", { status: 404 });
      return new Response(file.body, { headers: { "content-type": (file.httpMetadata && file.httpMetadata.contentType) || "application/octet-stream", "content-disposition": `attachment; filename="roninrecon-${key}"`, "cache-control": "private, no-store" } });
    }

    return json({ error: "Not found." }, 404);
  },
};
