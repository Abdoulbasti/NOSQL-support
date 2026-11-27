import { GlideClient } from "@valkey/valkey-glide";

export const CHANNEL = "notifications";

const addresses = [{ host: process.env.VALKEY_HOST!, port: 6379 }];

/**
 * 1. Crée le subscriber. 3. Chaque message reçu est affiché.
 */
export function createSubscriber(): Promise<GlideClient> {
  return GlideClient.createClient({
    addresses,
    pubsubSubscriptions: {
      // Aucun canal à la connexion : l'abonnement est fait à l'étape 2.
      channelsAndPatterns: {},
      // Glide appelle ce callback pour chaque message poussé par Valkey : on
      // affiche le canal puis le contenu.
      callback: (msg) => {
        console.log(msg.channel);
        console.log(msg.message);
      },
    },
  });
}

/**
 * 2. Abonne le subscriber au canal "notifications".
 */
export function subscribeToNotifications(
  subscriber: GlideClient,
): Promise<void> {
  // `subscribe` (et non `subscribeLazy`) attend la confirmation du serveur,
  // dans la limite de 5 s. Un message publié AVANT l'abonnement est perdu, car
  // le Pub/Sub ne stocke rien.
  return subscriber.subscribe(new Set([CHANNEL]), 5000);
}

/**
 * 4. Crée le publisher : une connexion distincte du subscriber.
 */
export function createPublisher(): Promise<GlideClient> {
  return GlideClient.createClient({ addresses });
}

/**
 * 5. Publie "hello" et renvoie le nombre d'abonnés qui l'ont reçu.
 */
export function publishHello(publisher: GlideClient): Promise<number> {
  // Attention : Glide prend le MESSAGE en premier et le CANAL en second, soit
  // l'inverse de la commande `PUBLISH notifications hello`.
  return publisher.publish("hello", CHANNEL);
}
