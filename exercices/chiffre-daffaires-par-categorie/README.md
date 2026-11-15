# Chiffre d'affaires par catégorie

## Énoncé

Chaque commande contient des lignes `{ categoryId, quantity, unitPrice }`.
Calculer le chiffre d'affaires par catégorie, pour les commandes `paid` uniquement, avec `aggregate([...])`. Forme du résultat : `{ _id: "computers", revenue: 1499 }`.

## Requête finale

```ts
await commands
  .aggregate([
    { $match: { status: "paid" } },
    { $unwind: "$lines" },
    {
      $group: {
        _id: "$lines.categoryId",
        revenue: { $sum: { $multiply: ["$lines.quantity", "$lines.unitPrice"] } },
      },
    },
  ])
  .toArray();
```

## Explication

- `$match` garde seulement les commandes `paid`. Il est placé en premier pour que les étapes suivantes traitent moins de documents.
- `$unwind: "$lines"` éclate chaque commande en un document par ligne, car une commande peut mélanger plusieurs catégories.
- `$group` regroupe par `lines.categoryId`, qui devient l'`_id` du résultat.
- Le revenu d'une ligne vaut `quantity × unitPrice` (`$multiply`), et `$sum` additionne ces revenus par catégorie.
- Le piège : `$sum: "$lines.unitPrice"` ignorerait les quantités. On obtiendrait par exemple 4497 au lieu de 5996 pour `computers`.
- L'énoncé ne donne aucun filtre de date, donc toutes les commandes `paid` comptent, y compris celle du 08-28.

## Résultat attendu sur le jeu de données

Ordre indifférent :

| _id | revenue | Détail (lignes `paid`) |
|---|---|---|
| computers | 5996 | 1×1499 + 1×1499 + 2×1499 |
| accessories | 1209 | 2×129 + 3×59 + 1×129 + 5×129 |
| ergonomics | 236 | 4×59 |

Si l'on comptait aussi la commande `pending` et la commande `cancelled`, on obtiendrait accessories = 1467 et ergonomics = 295.

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test chiffre-daffaires-par-categorie/solution.test.ts
```
