import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { MongoClient } from "mongodb";
import {
  findAffordableInStock,
  findAffordableInStockNaive,
  type Product,
} from "./solution.js";

// Jeu de données de mongo/documents/exo2/database/mongo/01-seed.js, recopié à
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
  },
];

const client = new MongoClient(process.env.MONGO_URL!);
const products = client
  .db("attention-aux-tableaux")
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

test("$elemMatch : renvoie exactement Laptop Air 13 et Laptop Essential", async () => {
  const result = await findAffordableInStock(products);

  assert.deepEqual(names(result), ["Laptop Air 13", "Laptop Essential"]);
  // Laptop Essential est retenu grâce à sa variante à 1599 € avec 3 en stock.
  const essential = result.find((p) => p.name === "Laptop Essential");
  assert.deepEqual(essential?.variants, [
    { color: "gray", price: 1599, stock: 3 },
  ]);
});

test("$elemMatch : exclut Laptop Pro 14 (product-1)", async () => {
  const ids = (await findAffordableInStock(products)).map((p) => p._id);

  // Sa variante à 1499 € a 0 en stock et sa variante en stock coûte 1899 € :
  // aucune variante ne remplit les deux conditions à la fois.
  assert.equal(ids.includes("product-1"), false);
});

test("requête naïve : renvoie Laptop Pro 14 à tort", async () => {
  const result = await findAffordableInStockNaive(products);

  // "variants.price" < 1600 est vrai grâce à la variante black (1499 €) et
  // "variants.stock" > 0 grâce à la variante silver (12) : deux variantes
  // différentes satisfont chacune une condition.
  assert.deepEqual(names(result), [
    "Laptop Air 13",
    "Laptop Essential",
    "Laptop Pro 14",
  ]);
  assert.ok(result.some((p) => p._id === "product-1"));
});
