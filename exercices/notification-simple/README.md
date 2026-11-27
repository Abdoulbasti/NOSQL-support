# Notification simple

## Énoncé

Avec le Pub/Sub de Valkey : 1. créer un subscriber ; 2. l'abonner au canal `notifications` ; 3. afficher chaque message reçu ; 4. créer un publisher ; 5. publier le message `hello`.

## Code final

```ts
import { GlideClient } from "@valkey/valkey-glide";

const addresses = [{ host: process.env.VALKEY_HOST!, port: 6379 }];

// 1. + 3. subscriber, avec un callback appelé pour chaque message reçu
const subscriber = await GlideClient.createClient({
  addresses,
  pubsubSubscriptions: {
    channelsAndPatterns: {},
    callback: (msg) => {
      console.log(msg.channel);
      console.log(msg.message);
    },
  },
});

// 2. abonnement, en attendant la confirmation du serveur (5 s max)
await subscriber.subscribe(new Set(["notifications"]), 5000);

// 4. publisher : une autre connexion
const publisher = await GlideClient.createClient({ addresses });

// 5. publication : le MESSAGE d'abord, le CANAL ensuite
await publisher.publish("hello", "notifications"); // => 1
```

En CLI, la publication équivaut à `PUBLISH notifications hello`, avec le canal en premier.

## Explication

- Le Pub/Sub est « fire and forget » : Valkey ne stocke pas les messages. Un message publié avant l'abonnement est perdu, d'où `subscribe(…, 5000)`, qui attend la confirmation, au lieu de `subscribeLazy`.
- Une connexion abonnée sert à recevoir. On utilise une deuxième connexion pour publier.
- Le `callback` déclaré dans `pubsubSubscriptions` reçoit chaque message sous la forme `{ channel, message }`.
- Piège de l'API Glide : `publish(message, channel)` prend les arguments dans l'ordre inverse de la commande `PUBLISH channel message`.
- `publish` renvoie le nombre d'abonnés qui ont reçu le message, ici `1`. Un `0` signifie que personne n'écoutait.

## Résultat attendu

```
notifications
hello
```

Le test vérifie aussi que `PUBSUB NUMSUB notifications` vaut 1 avant la publication, que `publish` renvoie 1, que l'attente est limitée à 5 s et que les deux clients sont fermés.

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test notification-simple/solution.test.ts
```
