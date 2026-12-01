import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { GlideClient } from "@valkey/valkey-glide";
import { addEvents, readEvents, STREAM } from "./solution.js";

const valkey = await GlideClient.createClient({
  addresses: [{ host: process.env.VALKEY_HOST!, port: 6379 }],
});

// Sans ce DEL, chaque relance ajouterait 2 événements de plus (4, 6…). Pas de
// FLUSHDB : les autres fichiers de test partagent ce Valkey.
beforeEach(async () => {
  await valkey.del([STREAM]);
});

after(() => {
  valkey.close();
});

test("XREAD depuis 0-0 relit exactement les 2 événements, dans l'ordre", async (t) => {
  const log = t.mock.method(console, "log", () => {});

  // Le stream a bien été supprimé avant le cas.
  assert.equal(await valkey.exists([STREAM]), 0);

  const ids = await addEvents(valkey);
  const result = await readEvents(valkey);

  assert.ok(result, "XREAD ne doit pas renvoyer null");
  assert.equal(result.length, 1);
  assert.equal(result[0].key, STREAM);

  const entries = result[0].value;
  // Les IDs relus sont ceux renvoyés par XADD, dans l'ordre d'ajout.
  assert.deepEqual(Object.keys(entries), ids);
  assert.deepEqual(entries, {
    [ids[0]]: [
      ["type", "product.updated"],
      ["productId", "product:1"],
    ],
    [ids[1]]: [
      ["type", "product.updated"],
      ["productId", "product:2"],
    ],
  });

  // Le résultat brut est affiché tel quel : un seul console.log, avec l'objet
  // renvoyé par XREAD lui-même.
  assert.equal(log.mock.callCount(), 1);
  assert.equal(log.mock.calls[0].arguments.length, 1);
  assert.equal(log.mock.calls[0].arguments[0], result);
});
