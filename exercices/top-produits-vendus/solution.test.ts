import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { MongoClient } from "mongodb";
import { topSellingProducts, type Command } from "./solution.js";

// Jeu de données de mongo/aggregations/exo3/database/mongo/01-seed.js, recopié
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

// AJOUTÉ POUR LE TEST, absent du seed du prof : des commandes paid sur 4 produits
// supplémentaires, pour avoir 7 produits vendus et vérifier que $limit coupe
// bien à 5. Totaux : product-4 = 4 + 6 = 10, product-5 = 6, product-7 = 5,
// product-6 = 2. Avec le seed (product-2 = 8, product-3 = 7, product-1 = 4),
// les 7 totaux sont tous différents.
const EXTRA_PAID_COMMANDS: Command[] = [
  {
    customer: {
      id: "customer-4",
      name: "Client test",
    },
    status: "paid",
    createdAt: new Date("2026-09-12T10:00:00Z"),
    lines: [
      {
        productId: "product-4",
        categoryId: "screens",
        quantity: 4,
        unitPrice: 299,
      },
      {
        productId: "product-5",
        categoryId: "accessories",
        quantity: 6,
        unitPrice: 89,
      },
    ],
  },

  {
    customer: {
      id: "customer-5",
      name: "Client test",
    },
    status: "paid",
    createdAt: new Date("2026-09-13T10:00:00Z"),
    lines: [
      {
        productId: "product-4",
        categoryId: "screens",
        quantity: 6,
        unitPrice: 299,
      },
      {
        productId: "product-6",
        categoryId: "accessories",
        quantity: 2,
        unitPrice: 179,
      },
      {
        productId: "product-7",
        categoryId: "ergonomics",
        quantity: 5,
        unitPrice: 49,
      },
    ],
  },
];

const client = new MongoClient(process.env.MONGO_URL!);
const commands = client.db("top-produits-vendus").collection<Command>("commands");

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

test("seed : product-2 (8), product-3 (7), product-1 (4), dans cet ordre", async () => {
  assert.deepEqual(await topSellingProducts(commands), [
    { _id: "product-2", totalQuantity: 8 },
    { _id: "product-3", totalQuantity: 7 },
    { _id: "product-1", totalQuantity: 4 },
  ]);
});

test("avec 7 produits vendus : exactement 5 résultats, par quantité décroissante", async () => {
  await commands.insertMany(structuredClone(EXTRA_PAID_COMMANDS));

  const result = await topSellingProducts(commands);

  assert.equal(result.length, 5);
  // product-1 (4) et product-6 (2) sont coupés par la limite.
  assert.deepEqual(result, [
    { _id: "product-4", totalQuantity: 10 },
    { _id: "product-2", totalQuantity: 8 },
    { _id: "product-3", totalQuantity: 7 },
    { _id: "product-5", totalQuantity: 6 },
    { _id: "product-7", totalQuantity: 5 },
  ]);
});

test("chaque document a exactement les clés _id et totalQuantity", async () => {
  const result = await topSellingProducts(commands);
  assert.equal(result.length, 3);

  for (const doc of result) {
    assert.deepEqual(Object.keys(doc).toSorted(), ["_id", "totalQuantity"]);
    assert.equal(typeof doc._id, "string");
    assert.equal(typeof doc.totalQuantity, "number");
  }
});
