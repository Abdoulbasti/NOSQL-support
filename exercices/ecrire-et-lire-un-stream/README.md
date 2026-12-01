# Écrire et lire un stream

## Énoncé

1. Ajouter deux événements dans `stream:events` ; 2. chaque événement contient `type` et `productId` ; 3. lire le stream depuis `0-0` ; 4. afficher le résultat brut.
Événements attendus : `product.updated product:1` puis `product.updated product:2`.

## Code final

```ts
await valkey.xadd("stream:events", [["type", "product.updated"], ["productId", "product:1"]]);
await valkey.xadd("stream:events", [["type", "product.updated"], ["productId", "product:2"]]);

const result = await valkey.xread({ "stream:events": "0-0" });
console.log(result);
```

Équivalent en CLI :

```
XADD stream:events * type product.updated productId product:1
XADD stream:events * type product.updated productId product:2
XREAD STREAMS stream:events 0-0
```

## Explication

- `XADD` ajoute une entrée à la fin du stream, qui est un journal en ajout seul. Avec `*`, l'option par défaut de Glide, Valkey génère l'ID `<millisecondes>-<séquence>`, toujours croissant.
- Chaque entrée est une liste de paires champ/valeur, ici `type` et `productId`.
- `XREAD … 0-0` renvoie les entrées d'ID supérieur à `0-0`, c'est-à-dire tout le stream depuis le début.
- Contrairement au Pub/Sub, les événements **restent stockés**. On peut les relire, et un lecteur absent ne perd rien.
- Conséquence : relancer le script **ajoute** 2 entrées de plus (4, 6…). Le test fait donc un `DEL stream:events` avant chaque cas.
- Format Glide : `[{ key, value: { "<id>": [[champ, valeur], …] } }]`, ou `null` si le stream n'existe pas.

## Résultat attendu

Sortie réelle de `console.log(result)`. Les IDs changent à chaque exécution, et ici les deux `XADD` sont tombés dans la même milliseconde, d'où `-0` puis `-1` :

```
[
  {
    key: 'stream:events',
    value: { '1796129974647-0': [Array], '1796129974647-1': [Array] }
  }
]
```

`[Array]` vient de `console.log`, qui n'affiche les objets imbriqués que jusqu'à la profondeur 2 (`console.dir(result, { depth: null })` montre tout). Le contenu complet est :

```json
[
  {
    "key": "stream:events",
    "value": {
      "1796129974647-0": [["type", "product.updated"], ["productId", "product:1"]],
      "1796129974647-1": [["type", "product.updated"], ["productId", "product:2"]]
    }
  }
]
```

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test ecrire-et-lire-un-stream/solution.test.ts
```
