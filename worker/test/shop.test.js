import test from "node:test";
import assert from "node:assert/strict";
import worker, { buildSessionParams, digitalLines, photoId, DIGITAL } from "../src/index.js";

const shop = {
  enabled: true, currency: "usd",
  prints: [{ id: "small", label: "8 × 12 in", price: 45 }, { id: "large", label: "16 × 24 in", price: 140.5 }, { id: "off", label: "Unpriced", price: 0 }],
  digital: { label: "Digital download", price: 25 },
  shipping: { label: "Tracked shipping, U.S.", price: 10, countries: ["us"] },
};
const work = [
  { title: "Moonlit switchbacks", image: "media/images/moonlit-switchbacks.jpg", sell_print: true, sell_digital: true },
  { title: "Rose, held", image: "media/images/rose.jpg", sell_digital: true },
  { title: "Bonfire", image: "media/images/bonfire.jpg" },
  { title: "Reel", image: "media/images/reel.jpg", sell_print: true, video_url: "https://youtu.be/x" },
];
const SITE = "https://roninrecon.com/";
const build = (items, s = shop) => buildSessionParams(s, work, { items }, SITE);

test("photo id is the file name without its extension", () => {
  assert.equal(photoId("media/images/moonlit-switchbacks.jpg"), "moonlit-switchbacks");
});

test("prices come from the shop, in cents, and prints ask for an address", () => {
  const p = build([{ id: "moonlit-switchbacks", option: "large", qty: 2, price: 1 }]);
  assert.equal(p.get("line_items[0][price_data][unit_amount]"), "14050");
  assert.equal(p.get("line_items[0][quantity]"), "2");
  assert.equal(p.get("line_items[0][price_data][product_data][name]"), "Moonlit switchbacks");
  assert.equal(p.get("shipping_address_collection[allowed_countries][0]"), "US");
  assert.equal(p.get("shipping_options[0][shipping_rate_data][fixed_amount][amount]"), "1000");
  assert.equal(p.get("metadata[line_1]"), "moonlit-switchbacks | Print, 16 × 24 in x2");
  assert.equal(p.get("success_url"), "https://roninrecon.com/?order={CHECKOUT_SESSION_ID}");
});

test("a download-only order asks for no address and no shipping", () => {
  const p = build([{ id: "rose", option: DIGITAL, qty: 1 }]);
  assert.equal(p.get("line_items[0][price_data][unit_amount]"), "2500");
  assert.ok(![...p.keys()].some((k) => k.startsWith("shipping")));
});

test("rejects what isn't for sale", () => {
  assert.throws(() => build([{ id: "bonfire", option: "small", qty: 1 }]), /no longer for sale/);
  assert.throws(() => build([{ id: "reel", option: "small", qty: 1 }]), /no longer for sale/);
  assert.throws(() => build([{ id: "rose", option: "small", qty: 1 }]), /isn't sold in that size/);
  assert.throws(() => build([{ id: "moonlit-switchbacks", option: "off", qty: 1 }]), /isn't sold in that size/);
  assert.throws(() => build([{ id: "moonlit-switchbacks", option: "nope", qty: 1 }]), /isn't sold in that size/);
  assert.throws(() => build([{ id: "moonlit-switchbacks", option: "small", qty: 0 }]), /quantity/);
  assert.throws(() => build([{ id: "moonlit-switchbacks", option: "small", qty: 11 }]), /quantity/);
  assert.throws(() => build([{ id: "rose", option: DIGITAL, qty: 2 }]), /once per order/);
  assert.throws(() => build([]), /empty/);
  assert.throws(() => build([{ id: "rose", option: DIGITAL, qty: 1 }, { id: "rose", option: DIGITAL, qty: 1 }]), /Duplicate/);
  assert.throws(() => build([{ id: "rose", option: DIGITAL, qty: 1 }], { ...shop, enabled: false }), /closed/);
});

test("only paid digital lines can be downloaded", () => {
  const line = (photo, option) => ({ price: { product: { name: photo, metadata: { photo, option } } } });
  const session = { payment_status: "paid", line_items: { data: [line("rose", DIGITAL), line("moonlit-switchbacks", "large"), line("../x", DIGITAL)] } };
  assert.deepEqual(digitalLines(session), [{ id: "rose", title: "rose" }]);
  assert.deepEqual(digitalLines({ ...session, payment_status: "unpaid" }), []);
});

test("worker: checkout reads prices from the site and returns Stripe's page", async () => {
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push([String(url), init]);
    if (String(url).endsWith("shop.json")) return Response.json(shop);
    if (String(url).endsWith("work.json")) return Response.json(work);
    return Response.json({ url: "https://checkout.stripe.com/c/pay/cs_test_1" });
  };
  try {
    const env = { STRIPE_SECRET_KEY: "sk_test_x", SITES: "https://roninrecon.com/,https://r0n1n9.github.io/roninrecon-mirror/" };
    const req = (body, origin) => new Request("https://shop.example/checkout", { method: "POST", headers: { origin }, body: JSON.stringify(body) });
    const res = await worker.fetch(req({ site: "https://r0n1n9.github.io/roninrecon-mirror/", items: [{ id: "rose", option: DIGITAL, qty: 1 }] }, "https://r0n1n9.github.io"), env);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("access-control-allow-origin"), "https://r0n1n9.github.io");
    assert.deepEqual(await res.json(), { url: "https://checkout.stripe.com/c/pay/cs_test_1" });
    const [stripeUrl, init] = calls[2];
    assert.equal(stripeUrl, "https://api.stripe.com/v1/checkout/sessions");
    assert.equal(init.body.get("success_url"), "https://r0n1n9.github.io/roninrecon-mirror/?order={CHECKOUT_SESSION_ID}");

    const evil = await worker.fetch(req({ site: "https://evil.example/", items: [{ id: "rose", option: DIGITAL, qty: 1 }] }, "https://evil.example"), env);
    assert.equal(evil.headers.get("access-control-allow-origin"), "https://roninrecon.com");
    assert.equal(calls.at(-1)[1].body.get("success_url"), "https://roninrecon.com/?order={CHECKOUT_SESSION_ID}");

    const bad = await worker.fetch(req({ items: [{ id: "bonfire", option: "small", qty: 1 }] }, "https://roninrecon.com"), env);
    assert.equal(bad.status, 400);
    const off = await worker.fetch(req({ items: [] }, "https://roninrecon.com"), { SITES: env.SITES });
    assert.equal(off.status, 503);
  } finally { globalThis.fetch = real; }
});
