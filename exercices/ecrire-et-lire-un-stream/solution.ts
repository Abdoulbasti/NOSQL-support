import type {
  GlideClient,
  GlideRecord,
  StreamEntryDataType,
} from "@valkey/valkey-glide";

export const STREAM = "stream:events";

/**
 * 1. + 2. Ajoute deux événements { type, productId } dans le stream.
 * Renvoie les IDs générés, dans l'ordre d'ajout.
 */
export async function addEvents(valkey: GlideClient): Promise<string[]> {
  // XADD stream:events * type product.updated productId product:1
  // Sans option `id`, Glide envoie "*" : Valkey génère un ID "<ms>-<seq>"
  // strictement croissant. Un stream est un journal en ajout seul, et chaque
  // entrée est une liste de paires champ/valeur.
  const first = await valkey.xadd(STREAM, [
    ["type", "product.updated"],
    ["productId", "product:1"],
  ]);
  const second = await valkey.xadd(STREAM, [
    ["type", "product.updated"],
    ["productId", "product:2"],
  ]);
  // xadd ne renvoie null qu'avec l'option makeStream: false (NOMKSTREAM), que
  // l'on n'utilise pas.
  return [String(first), String(second)];
}

/**
 * 3. + 4. Lit le stream depuis 0-0 et affiche le résultat brut.
 */
export async function readEvents(
  valkey: GlideClient,
): Promise<GlideRecord<StreamEntryDataType> | null> {
  // XREAD STREAMS stream:events 0-0 : "0-0" est l'ID minimal, donc on lit
  // toutes les entrées d'ID supérieur, c'est-à-dire tout le stream depuis le
  // début. Contrairement au Pub/Sub, les événements restent stockés et
  // peuvent être relus.
  const result = await valkey.xread({ [STREAM]: "0-0" });
  // Format Glide : [{ key, value: { "<id>": [[champ, valeur], …] } }], ou
  // null si le stream n'existe pas.
  console.log(result);
  return result;
}
