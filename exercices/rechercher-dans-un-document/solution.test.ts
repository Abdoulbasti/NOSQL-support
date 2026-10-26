import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { MongoClient } from "mongodb";
import { findAccessoriesInStock, type Product } from "./solution.js";

// Jeu de données de mongo/documents/exo1/database/mongo/01-seed.js, recopié à
// l'identique. Seul ajout : les _id "product-N", dans l'ordre du seed.
const PRODUCTS: Product[] = [
  {
    _id: "product-1",
    name: "Laptop Pro 14",
    price: 1499,
    categories: [
      { id: "computers", name: "Ordinateurs" },
    ],
    stock: {
      quantity: 12,
    },
  },
  {
    _id: "product-2",
    name: "Clavier mécanique",
    price: 129,
    categories: [
      { id: "accessories", name: "Accessoires" },
    ],
    stock: {
      quantity: 50,
    },
  },
  {
    _id: "product-3",
    name: "Souris verticale",
    price: 59,
    categories: [
      { id: "accessories", name: "Accessoires" },
      { id: "ergonomics", name: "Ergonomie" },
    ],
    stock: {
      quantity: 30,
    },
  },
  {
    _id: "product-4",
    name: "Webcam 4K",
    price: 179,
    categories: [
      { id: "accessories", name: "Accessoires" },
    ],
    stock: {
      quantity: 8,
    },
  },
  {
    _id: "product-5",
    name: "Écran 27 pouces",
    price: 299,
    categories: [
      { id: "screens", name: "Écrans" },
    ],
    stock: {
      quantity: 45,
    },
  },
  {
    _id: "product-6",
    name: "Dock USB-C",
    price: 89,
    categories: [
      { id: "accessories", name: "Accessoires" },
    ],
    stock: {
      quantity: 20,
    },
  },
];

const client = new MongoClient(process.env.MONGO_URL!);
const products = client
  .db("rechercher-dans-un-document")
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

const names = (result: Product[]) => result.map((p) => p.name).toSorted();

test("renvoie exactement Clavier mécanique, Souris verticale et Dock USB-C", async () => {
  const result = await findAccessoriesInStock(products);

  assert.deepEqual(names(result), [
    "Clavier mécanique",
    "Dock USB-C",
    "Souris verticale",
  ]);
  // Les documents sont renvoyés complets et intacts.
  assert.deepEqual(
    result.toSorted((a, b) => a._id.localeCompare(b._id)),
    [PRODUCTS[1], PRODUCTS[2], PRODUCTS[5]],
  );
});

test("inclut Dock USB-C, dont le stock vaut 20 pile (borne incluse)", async () => {
  const result = await findAccessoriesInStock(products);
  const dock = result.find((p) => p.name === "Dock USB-C");

  assert.ok(dock, "Dock USB-C doit être dans le résultat");
  assert.equal(dock.stock.quantity, 20);
});

test("exclut Webcam 4K (accessories, stock 8) et Écran 27 pouces (screens, stock 45)", async () => {
  const result = names(await findAccessoriesInStock(products));

  assert.equal(result.includes("Webcam 4K"), false);
  assert.equal(result.includes("Écran 27 pouces"), false);
});
