import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { MongoClient } from "mongodb";
import {
  updateQuantity,
  updateQuantityDeveloper,
  type Product,
} from "./solution.js";

// Jeu de données de mongo/documents/exo3/database/mongo/01-seed.js, recopié à
// l'identique. Seul ajout : les _id "product-N", dans l'ordre du seed.
const PRODUCTS: Product[] = [
  {
    _id: "product-1",
    name: "Laptop Pro 14",
    variants: [
      {
        color: "black",
        price: 1499,
        stock: 0,
      },
      {
        color: "silver",
        price: 1899,
        stock: 12,
      },
    ],
    stock: {
      quantity: 12,
      reserved: 3,
      warehouse: "PAR",
    },
  },

  {
    _id: "product-2",
    name: "Laptop Air 13",
    variants: [
      {
        color: "black",
        price: 1299,
        stock: 8,
      },
      {
        color: "blue",
        price: 1399,
        stock: 0,
      },
    ],
    stock: {
      quantity: 8,
      reserved: 2,
      warehouse: "LYO",
    },
  },

  {
    _id: "product-3",
    name: "Laptop Ultra 16",
    variants: [
      {
        color: "black",
        price: 1799,
        stock: 15,
      },
      {
        color: "silver",
        price: 1999,
        stock: 20,
      },
    ],
    stock: {
      quantity: 35,
      reserved: 5,
      warehouse: "PAR",
    },
  },

  {
    _id: "product-4",
    name: "Laptop Mini",
    variants: [
      {
        color: "white",
        price: 999,
        stock: 0,
      },
    ],
    stock: {
      quantity: 0,
      reserved: 0,
      warehouse: "LIL",
    },
  },

  {
    _id: "product-5",
    name: "Laptop Essential",
    variants: [
      {
        color: "gray",
        price: 1599,
        stock: 3,
      },
    ],
    stock: {
      quantity: 3,
      reserved: 1,
      warehouse: "PAR",
    },
  },
];

const client = new MongoClient(process.env.MONGO_URL!);
const products = client
  .db("modifier-un-document-imbrique")
  .collection<Product>("products");

before(async () => {
  await client.connect();
});

beforeEach(async () => {
  await products.drop();
  await products.insertMany(PRODUCTS);
});

after(async () => {
  await client.close();
});

const productOne = () => products.findOne({ _id: "product-1" });

const otherProducts = () =>
  products.find({ _id: { $ne: "product-1" } }).sort({ _id: 1 }).toArray();

test("requête du développeur : stock est remplacé par { quantity: 8 }", async () => {
  const result = await updateQuantityDeveloper(products);
  assert.equal(result.matchedCount, 1);

  const doc = await productOne();
  assert.ok(doc, "product-1 doit exister");
  // reserved et warehouse ont disparu.
  assert.deepEqual(doc.stock, { quantity: 8 });
  // Le reste du document est intact.
  assert.equal(doc.name, "Laptop Pro 14");
  assert.deepEqual(doc.variants, PRODUCTS[0].variants);
  assert.deepEqual(doc, { ...PRODUCTS[0], stock: { quantity: 8 } });
});

test("requête du développeur : les 4 autres produits sont inchangés", async () => {
  await updateQuantityDeveloper(products);

  assert.deepEqual(await otherProducts(), PRODUCTS.slice(1));
});

test("requête corrigée : seul stock.quantity passe à 8", async () => {
  const result = await updateQuantity(products);
  assert.equal(result.matchedCount, 1);
  assert.equal(result.modifiedCount, 1);

  const doc = await productOne();
  assert.ok(doc, "product-1 doit exister");
  assert.deepEqual(doc.stock, { quantity: 8, reserved: 3, warehouse: "PAR" });
  assert.deepEqual(doc, {
    ...PRODUCTS[0],
    stock: { quantity: 8, reserved: 3, warehouse: "PAR" },
  });
});

test("requête corrigée : les 4 autres produits sont inchangés", async () => {
  await updateQuantity(products);

  assert.deepEqual(await otherProducts(), PRODUCTS.slice(1));
});
