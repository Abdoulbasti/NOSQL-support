import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { MongoClient } from "mongodb";
import {
  createCategoryIndex,
  explainFindAccessories,
  findAccessories,
  findStages,
  type Product,
} from "./solution.js";

// Jeu de données de mongo/indexes/exo1/database/mongo/01-seed.js, recopié à
// l'identique (les _id y sont déjà présents).
const PRODUCTS: Product[] = [
  {
    _id: "product-1",
    name: "Laptop Pro 14",
    price: 1499,
    categories: [
      { id: "computers", name: "Ordinateurs" },
    ],
  },
  {
    _id: "product-2",
    name: "Clavier mécanique",
    price: 129,
    categories: [
      { id: "accessories", name: "Accessoires" },
    ],
  },
  {
    _id: "product-3",
    name: "Souris verticale",
    price: 59,
    categories: [
      { id: "accessories", name: "Accessoires" },
      { id: "ergonomics", name: "Ergonomie" },
    ],
  },
  {
    _id: "product-4",
    name: "Écran 27 pouces",
    price: 299,
    categories: [
      { id: "screens", name: "Écrans" },
    ],
  },
  {
    _id: "product-5",
    name: "Dock USB-C",
    price: 89,
    categories: [
      { id: "accessories", name: "Accessoires" },
    ],
  },
];

const client = new MongoClient(process.env.MONGO_URL!);
const products = client
  .db("creer-et-utiliser-un-index")
  .collection<Product>("products");

before(async () => {
  await client.connect();
});

beforeEach(async () => {
  // drop() supprime aussi les index : chaque cas repart sans categories.id_1.
  await products.drop();
  await products.insertMany(PRODUCTS);
});

after(async () => {
  await client.close();
});

const ids = (result: Product[]) => result.map((p) => p._id).toSorted();

test("AVANT l'index : COLLSCAN et 5 documents examinés", async () => {
  assert.deepEqual(ids(await findAccessories(products)), [
    "product-2",
    "product-3",
    "product-5",
  ]);

  const explain = await explainFindAccessories(products);
  const plan = explain.queryPlanner.winningPlan;

  assert.equal(findStages(plan, "COLLSCAN").length, 1);
  assert.equal(findStages(plan, "IXSCAN").length, 0);
  assert.equal(explain.executionStats.totalDocsExamined, 5);
});

test("l'index créé est { 'categories.id': 1 }, nommé categories.id_1", async () => {
  const name = await createCategoryIndex(products);
  assert.equal(name, "categories.id_1");

  const index = (await products.indexes()).find(
    (i) => i.name === "categories.id_1",
  );
  assert.ok(index, "l'index categories.id_1 doit exister");
  assert.deepEqual(index.key, { "categories.id": 1 });
});

test("APRÈS l'index : mêmes résultats, IXSCAN sur categories.id_1, 3 documents examinés", async () => {
  await createCategoryIndex(products);

  assert.deepEqual(ids(await findAccessories(products)), [
    "product-2",
    "product-3",
    "product-5",
  ]);

  const explain = await explainFindAccessories(products);
  const plan = explain.queryPlanner.winningPlan;
  const ixscans = findStages(plan, "IXSCAN");

  assert.ok(
    ixscans.some((s) => s.indexName === "categories.id_1"),
    `IXSCAN sur categories.id_1 attendu dans ${JSON.stringify(plan)}`,
  );
  assert.equal(findStages(plan, "COLLSCAN").length, 0);
  assert.equal(explain.executionStats.totalDocsExamined, 3);
});
