import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { GlideClient } from "@valkey/valkey-glide";
import {
  addRecentlyViewed,
  cacheProduct,
  getCachedProduct,
  incrementViews,
  isOnline,
  keys,
  markOnline,
  mostViewed,
  ONLINE_TTL_SECONDS,
  PRODUCT_CACHE_TTL_SECONDS,
  recordView,
  saveSession,
  type ProductSheet,
} from "./solution.js";

const valkey = await GlideClient.createClient({
  addresses: [{ host: process.env.VALKEY_HOST!, port: 6379 }],
});

// Les autres fichiers de test tournent en parallèle sur le même Valkey : pas de
// FLUSHDB, on supprime uniquement les clés de cet exercice.
beforeEach(async () => {
  let cursor = "0";
  do {
    const [next, found] = await valkey.scan(cursor, {
      match: "choisir-une-structure:*",
    });
    if (found.length > 0) {
      await valkey.del(found);
    }
    cursor = next.toString();
  } while (cursor !== "0");
});

after(() => {
  valkey.close();
});

test("1. vues d'un produit : String + INCR, 3 vues donnent 3", async () => {
  assert.equal(await incrementViews(valkey, "product-1"), 1);
  assert.equal(await incrementViews(valkey, "product-1"), 2);
  assert.equal(await incrementViews(valkey, "product-1"), 3);

  const key = keys.views("product-1");
  assert.equal(await valkey.type(key), "string");
  assert.equal(await valkey.get(key), "3");
});

test("2. session : Hash, HGETALL renvoie exactement les champs écrits", async () => {
  const fields = { userId: "user-1", cartId: "cart-42", locale: "fr-FR" };
  await saveSession(valkey, "session-abc", fields);

  const key = keys.session("session-abc");
  assert.equal(await valkey.type(key), "hash");
  // HGETALL brut : Glide renvoie [{ field, value }, …].
  const stored = Object.fromEntries(
    (await valkey.hgetall(key)).map(({ field, value }) => [
      field.toString(),
      value.toString(),
    ]),
  );
  assert.deepEqual(stored, fields);
});

test("3. derniers consultés : List, 25 consultations donnent les 20 plus récentes", async () => {
  for (let i = 1; i <= 25; i++) {
    await addRecentlyViewed(valkey, "user-1", `product-${i}`);
  }

  const key = keys.recentlyViewed("user-1");
  assert.equal(await valkey.type(key), "list");
  const expected = Array.from({ length: 20 }, (_, i) => `product-${25 - i}`);
  // Le plus récent (product-25) d'abord, et product-1 à product-5 éliminés.
  assert.deepEqual(await valkey.lrange(key, 0, -1), expected);
});

test("4. utilisateur connecté : String avec TTL (SET … EX)", async () => {
  await markOnline(valkey, "user-1");

  const key = keys.online("user-1");
  assert.equal(await valkey.type(key), "string");
  assert.equal(await valkey.exists([key]), 1);
  const ttl = await valkey.ttl(key);
  assert.ok(ttl > 0 && ttl <= ONLINE_TTL_SECONDS, `TTL inattendu : ${ttl}`);

  assert.equal(await isOnline(valkey, "user-1"), true);
  assert.equal(await isOnline(valkey, "user-2"), false);
});

test("5. plus consultés : Sorted Set + ZINCRBY, classement décroissant exact", async () => {
  const views = [
    "product-a", "product-b", "product-a", "product-c", "product-b",
    "product-b", "product-a", "product-b", "product-b",
  ];
  for (const productId of views) {
    await recordView(valkey, productId);
  }

  assert.equal(await valkey.type(keys.mostViewed), "zset");
  assert.deepEqual(await mostViewed(valkey, 3), [
    { productId: "product-b", views: 5 },
    { productId: "product-a", views: 3 },
    { productId: "product-c", views: 1 },
  ]);
});

test("6. cache fiche produit : String JSON avec TTL, relue à l'identique", async () => {
  const product: ProductSheet = {
    _id: "product-3",
    name: "Souris verticale",
    price: 59,
    categories: [
      { id: "accessories", name: "Accessoires" },
      { id: "ergonomics", name: "Ergonomie" },
    ],
    stock: { quantity: 30 },
  };
  await cacheProduct(valkey, product);

  const key = keys.productCache("product-3");
  assert.equal(await valkey.type(key), "string");
  assert.deepStrictEqual(await getCachedProduct(valkey, "product-3"), product);
  const ttl = await valkey.ttl(key);
  assert.ok(ttl > 0 && ttl <= PRODUCT_CACHE_TTL_SECONDS, `TTL inattendu : ${ttl}`);
});
