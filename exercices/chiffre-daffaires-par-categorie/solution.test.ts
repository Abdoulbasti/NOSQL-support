import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { MongoClient } from "mongodb";
import {
  revenueByCategory,
  type CategoryRevenue,
  type Command,
} from "./solution.js";

// Jeu de données de mongo/aggregations/exo2/database/mongo/01-seed.js, recopié
// à l'identique. Les _id restent des ObjectId générés à l'insertion.
const COMMANDS: Command[] = [
  {
    customer: {
      id: "customer-1",
      name: "Alice Martin",
    },
    status: "paid",
    createdAt: new Date("2026-08-28T10:00:00Z"),
    lines: [
      {
        productId: "product-1",
        categoryId: "computers",
        quantity: 1,
        unitPrice: 1499,
      },
    ],
  },

  {
    customer: {
      id: "customer-2",
      name: "Nassim Bernard",
    },
    status: "pending",
    createdAt: new Date("2026-09-02T09:00:00Z"),
    lines: [
      {
        productId: "product-2",
        categoryId: "accessories",
        quantity: 1,
        unitPrice: 129,
      },
    ],
  },

  {
    customer: {
      id: "customer-1",
      name: "Alice Martin",
    },
    status: "paid",
    createdAt: new Date("2026-09-01T10:00:00Z"),
    lines: [
      {
        productId: "product-1",
        categoryId: "computers",
        quantity: 1,
        unitPrice: 1499,
      },
      {
        productId: "product-2",
        categoryId: "accessories",
        quantity: 2,
        unitPrice: 129,
      },
    ],
  },

  {
    customer: {
      id: "customer-2",
      name: "Nassim Bernard",
    },
    status: "paid",
    createdAt: new Date("2026-09-03T14:30:00Z"),
    lines: [
      {
        productId: "product-3",
        categoryId: "accessories",
        quantity: 3,
        unitPrice: 59,
      },
    ],
  },

  {
    customer: {
      id: "customer-3",
      name: "Julie Robert",
    },
    status: "cancelled",
    createdAt: new Date("2026-09-05T08:00:00Z"),
    lines: [
      {
        productId: "product-2",
        categoryId: "accessories",
        quantity: 1,
        unitPrice: 129,
      },
      {
        productId: "product-3",
        categoryId: "ergonomics",
        quantity: 1,
        unitPrice: 59,
      },
    ],
  },

  {
    customer: {
      id: "customer-3",
      name: "Julie Robert",
    },
    status: "paid",
    createdAt: new Date("2026-09-06T16:20:00Z"),
    lines: [
      {
        productId: "product-1",
        categoryId: "computers",
        quantity: 2,
        unitPrice: 1499,
      },
      {
        productId: "product-2",
        categoryId: "accessories",
        quantity: 1,
        unitPrice: 129,
      },
      {
        productId: "product-3",
        categoryId: "ergonomics",
        quantity: 4,
        unitPrice: 59,
      },
    ],
  },

  {
    customer: {
      id: "customer-1",
      name: "Alice Martin",
    },
    status: "paid",
    createdAt: new Date("2026-09-10T11:45:00Z"),
    lines: [
      {
        productId: "product-2",
        categoryId: "accessories",
        quantity: 5,
        unitPrice: 129,
      },
    ],
  },
];

const client = new MongoClient(process.env.MONGO_URL!);
const commands = client
  .db("chiffre-daffaires-par-categorie")
  .collection<Command>("commands");

before(async () => {
  await client.connect();
});

beforeEach(async () => {
  await commands.drop();
  // insertMany ajoute un _id aux objets qu'on lui passe : on insère une copie
  // pour que chaque cas reparte du seed d'origine.
  await commands.insertMany(structuredClone(COMMANDS));
});

after(async () => {
  await client.close();
});

const byId = (a: CategoryRevenue, b: CategoryRevenue) =>
  a._id.localeCompare(b._id);

const revenueOf = (result: CategoryRevenue[], categoryId: string) =>
  result.find((r) => r._id === categoryId)?.revenue;

test("renvoie exactement le CA des 3 catégories", async () => {
  const result = await revenueByCategory(commands);

  assert.deepEqual(
    result.toSorted(byId),
    [
      { _id: "computers", revenue: 5996 },
      { _id: "accessories", revenue: 1209 },
      { _id: "ergonomics", revenue: 236 },
    ].toSorted(byId),
  );
});

test("le revenu d'une ligne vaut quantity × unitPrice, pas seulement unitPrice", async () => {
  const result = await revenueByCategory(commands);

  // Lignes paid : 08-28, 09-01, 09-06 (×2).
  assert.equal(revenueOf(result, "computers"), 1 * 1499 + 1 * 1499 + 2 * 1499);
  assert.notEqual(revenueOf(result, "computers"), 1499 + 1499 + 1499);
  // Lignes paid : 09-01 (2 × 129), 09-03 (3 × 59), 09-06 (1 × 129), 09-10 (5 × 129).
  assert.equal(revenueOf(result, "accessories"), 2 * 129 + 3 * 59 + 1 * 129 + 5 * 129);
  assert.notEqual(revenueOf(result, "accessories"), 129 + 59 + 129 + 129);
  // Ligne paid : 09-06 (4 × 59).
  assert.equal(revenueOf(result, "ergonomics"), 4 * 59);
  assert.notEqual(revenueOf(result, "ergonomics"), 59);
});

test("exclut les commandes pending et cancelled", async () => {
  const result = await revenueByCategory(commands);

  // En les comptant, on ajouterait la pending du 09-02 (accessories 1 × 129)
  // et la cancelled du 09-05 (accessories 1 × 129, ergonomics 1 × 59).
  assert.equal(revenueOf(result, "accessories"), 1209);
  assert.notEqual(revenueOf(result, "accessories"), 1209 + 129 + 129); // 1467
  assert.equal(revenueOf(result, "ergonomics"), 236);
  assert.notEqual(revenueOf(result, "ergonomics"), 236 + 59); // 295
});

test("chaque document a exactement les clés _id et revenue", async () => {
  const result = await revenueByCategory(commands);
  assert.equal(result.length, 3);

  for (const doc of result) {
    assert.deepEqual(Object.keys(doc).toSorted(), ["_id", "revenue"]);
    assert.equal(typeof doc._id, "string");
    assert.equal(typeof doc.revenue, "number");
  }
});
