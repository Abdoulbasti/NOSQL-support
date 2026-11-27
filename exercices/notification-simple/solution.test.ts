import assert from "node:assert/strict";
import { test } from "node:test";
import { ClosingError } from "@valkey/valkey-glide";
import {
  CHANNEL,
  createPublisher,
  createSubscriber,
  publishHello,
  subscribeToNotifications,
} from "./solution.js";

// Rejette après `ms` : le test échoue au lieu de bloquer si rien n'arrive.
const timeout = (ms: number) =>
  new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error(`aucun message reçu en ${ms} ms`)), ms).unref();
  });

test("le subscriber affiche notifications puis hello", async (t) => {
  // Capture de console.log : on résout `received` à la 2ᵉ ligne affichée.
  let onSecondLine!: () => void;
  const received = new Promise<void>((resolve) => (onSecondLine = resolve));
  let lines = 0;
  const log = t.mock.method(console, "log", () => {
    lines += 1;
    if (lines === 2) {
      onSecondLine();
    }
  });

  const subscriber = await createSubscriber();
  const publisher = await createPublisher();
  try {
    await subscribeToNotifications(subscriber);

    // Le subscriber est abonné AVANT la publication.
    assert.deepEqual(await publisher.pubsubNumSub([CHANNEL]), [
      { channel: CHANNEL, numSub: 1 },
    ]);

    // PUBLISH renvoie le nombre d'abonnés qui ont reçu le message.
    assert.equal(await publishHello(publisher), 1);

    await Promise.race([received, timeout(5000)]);
    assert.deepEqual(
      log.mock.calls.map((call) => call.arguments),
      [["notifications"], ["hello"]],
    );
  } finally {
    subscriber.close();
    publisher.close();
  }

  // Les deux clients sont fermés : toute nouvelle commande est refusée.
  await assert.rejects(async () => subscriber.ping(), ClosingError);
  await assert.rejects(async () => publisher.ping(), ClosingError);
});
