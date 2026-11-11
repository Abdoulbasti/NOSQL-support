import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { MongoClient, ObjectId } from "mongodb";
import {
  findPaidCommandsSinceSeptember,
  type Command,
  type PaidCommandSummary,
} from "./solution.js";

// Jeu de données de mongo/aggregations/exo1/database/mongo/01-seed.js, recopié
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
const commands = client.db("filtrer-et-projeter").collection<Command>("commands");

// _id générés par MongoDB pour chaque commande du seed, en chaîne hexadécimale,
// dans l'ordre du seed (ids[0] = 1re commande…).
let ids: string[] = [];

before(async () => {
  await client.connect();
});

beforeEach(async () => {
  await commands.drop();
  // insertMany ajoute un _id aux objets qu'on lui passe : on insère une copie
  // pour que chaque cas reparte du seed d'origine.
  const { insertedIds } = await commands.insertMany(structuredClone(COMMANDS));
  ids = COMMANDS.map((_, i) => insertedIds[i].toHexString());
});

after(async () => {
  await client.close();
});

const byCommandId = (a: PaidCommandSummary, b: PaidCommandSummary) =>
  a.commandId.localeCompare(b.commandId);

test("renvoie exactement les 4 commandes paid depuis le 2026-09-01", async () => {
  const result = await findPaidCommandsSinceSeptember(commands);

  assert.deepEqual(
    result.toSorted(byCommandId),
    [
      { commandId: ids[2], customerId: "customer-1", linesCount: 2 },
      { commandId: ids[3], customerId: "customer-2", linesCount: 1 },
      { commandId: ids[5], customerId: "customer-3", linesCount: 3 },
      { commandId: ids[6], customerId: "customer-1", linesCount: 1 },
    ].toSorted(byCommandId),
  );
});

test("inclut la commande paid du 2026-09-01T10:00Z et exclut 2026-08-28, pending et cancelled", async () => {
  const commandIds = (await findPaidCommandsSinceSeptember(commands)).map(
    (c) => c.commandId,
  );

  // « depuis » est une borne incluse.
  assert.equal(commandIds.includes(ids[2]), true, "paid du 2026-09-01T10:00Z");
  assert.equal(commandIds.includes(ids[0]), false, "paid du 2026-08-28");
  assert.equal(commandIds.includes(ids[1]), false, "pending");
  assert.equal(commandIds.includes(ids[4]), false, "cancelled");
});

test("chaque document a exactement commandId, customerId et linesCount, aux bons types", async () => {
  const result = await findPaidCommandsSinceSeptember(commands);
  assert.equal(result.length, 4);

  for (const summary of result) {
    assert.deepEqual(Object.keys(summary).toSorted(), [
      "commandId",
      "customerId",
      "linesCount",
    ]);
    assert.equal("_id" in summary, false);
    assert.equal(typeof summary.commandId, "string");
    assert.equal(typeof summary.linesCount, "number");

    // commandId est bien l'_id de la commande d'origine.
    const original = await commands.findOne({
      _id: new ObjectId(summary.commandId),
    });
    assert.ok(original, `commande ${summary.commandId} introuvable`);
    assert.equal(summary.customerId, original.customer.id);
    assert.equal(summary.linesCount, original.lines.length);
  }
});
