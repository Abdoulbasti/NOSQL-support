import { TimeUnit, type GlideClient } from "@valkey/valkey-glide";

// Toutes les clés de l'exercice partagent ce préfixe (convention "domaine:id:champ").
const PREFIX = "choisir-une-structure:";

export const keys = {
  views: (productId: string) => `${PREFIX}product:${productId}:views`,
  session: (sessionId: string) => `${PREFIX}session:${sessionId}`,
  recentlyViewed: (userId: string) => `${PREFIX}user:${userId}:recently-viewed`,
  online: (userId: string) => `${PREFIX}user:${userId}:online`,
  mostViewed: `${PREFIX}products:most-viewed`,
  productCache: (productId: string) => `${PREFIX}cache:product:${productId}`,
};

export const RECENTLY_VIEWED_LIMIT = 20;
export const ONLINE_TTL_SECONDS = 60;
export const PRODUCT_CACHE_TTL_SECONDS = 300;

export interface ProductSheet {
  _id: string;
  name: string;
  price: number;
  categories: { id: string; name: string }[];
  stock: { quantity: number };
}

/**
 * 1. Nombre de vues d'un produit : String + INCR.
 */
export function incrementViews(
  valkey: GlideClient,
  productId: string,
): Promise<number> {
  // INCR est atomique : deux requêtes simultanées ne perdent jamais de vue. Il
  // crée la clé à 0 si elle n'existe pas, puis renvoie la nouvelle valeur.
  return valkey.incr(keys.views(productId));
}

/**
 * 2. Champs d'une session utilisateur : Hash + HSET.
 */
export async function saveSession(
  valkey: GlideClient,
  sessionId: string,
  fields: Record<string, string>,
): Promise<void> {
  // Un Hash stocke des paires champ/valeur sous une seule clé. On peut lire ou
  // modifier un champ sans réécrire toute la session.
  await valkey.hset(keys.session(sessionId), fields);
}

/**
 * 3. Les 20 derniers produits consultés : List + LPUSH + LTRIM.
 */
export async function addRecentlyViewed(
  valkey: GlideClient,
  userId: string,
  productId: string,
): Promise<void> {
  const key = keys.recentlyViewed(userId);
  // LPUSH ajoute en tête de liste : le plus récent est à l'index 0.
  await valkey.lpush(key, [productId]);
  // LTRIM 0 19 ne garde que les 20 premiers éléments, donc la liste ne grossit
  // jamais. Pour rendre les deux commandes atomiques, on les enverrait dans
  // une transaction (MULTI).
  await valkey.ltrim(key, 0, RECENTLY_VIEWED_LIMIT - 1);
}

/**
 * 4a. Marquer un utilisateur connecté : String avec TTL (SET … EX).
 */
export async function markOnline(
  valkey: GlideClient,
  userId: string,
): Promise<void> {
  // La valeur importe peu, c'est l'EXISTENCE de la clé qui compte. Le TTL fait
  // disparaître la clé si le client ne la renouvelle plus (déconnexion,
  // crash), sans aucun nettoyage manuel.
  await valkey.set(keys.online(userId), "1", {
    expiry: { type: TimeUnit.Seconds, count: ONLINE_TTL_SECONDS },
  });
}

/**
 * 4b. Savoir si un utilisateur est connecté : EXISTS.
 */
export async function isOnline(
  valkey: GlideClient,
  userId: string,
): Promise<boolean> {
  // EXISTS renvoie le nombre de clés existantes parmi celles demandées.
  return (await valkey.exists([keys.online(userId)])) === 1;
}

/**
 * 5a. Compter une consultation pour le classement : Sorted Set + ZINCRBY.
 */
export function recordView(
  valkey: GlideClient,
  productId: string,
): Promise<number> {
  // ZINCRBY ajoute 1 au score du membre (le crée à 0 s'il n'existe pas), et
  // le Sorted Set reste trié par score à chaque écriture.
  return valkey.zincrby(keys.mostViewed, 1, productId);
}

/**
 * 5b. Classement des produits les plus consultés, du plus au moins vu.
 */
export async function mostViewed(
  valkey: GlideClient,
  limit: number,
): Promise<{ productId: string; views: number }[]> {
  // ZRANGE 0 limit-1 REV WITHSCORES : les `limit` meilleurs scores, par ordre
  // décroissant. Glide renvoie [{ element, score }, …].
  const ranking = await valkey.zrangeWithScores(
    keys.mostViewed,
    { start: 0, end: limit - 1 },
    { reverse: true },
  );
  return ranking.map(({ element, score }) => ({
    productId: element.toString(),
    views: score,
  }));
}

/**
 * 6a. Mettre en cache une fiche produit complète : String JSON + TTL.
 */
export async function cacheProduct(
  valkey: GlideClient,
  product: ProductSheet,
): Promise<void> {
  // La fiche est lue et écrite d'un bloc : une String JSON suffit (un seul
  // GET). Le TTL borne la durée pendant laquelle le cache peut être périmé.
  await valkey.set(keys.productCache(product._id), JSON.stringify(product), {
    expiry: { type: TimeUnit.Seconds, count: PRODUCT_CACHE_TTL_SECONDS },
  });
}

/**
 * 6b. Relire la fiche en cache, ou null si elle a expiré.
 */
export async function getCachedProduct(
  valkey: GlideClient,
  productId: string,
): Promise<ProductSheet | null> {
  const json = await valkey.get(keys.productCache(productId));
  return json === null ? null : (JSON.parse(json.toString()) as ProductSheet);
}
