# Top produits vendus

## Énoncé

À partir des commandes `paid`, trouver les 5 produits les plus vendus, avec `aggregate([...])`. Forme du résultat : `{ _id: "product-1", totalQuantity: 42 }`.
Contraintes : éclater les lignes de commande, regrouper par produit, trier du plus vendu au moins vendu et limiter à 5 résultats.

## Requête finale

```ts
await commands
  .aggregate([
    { $match: { status: "paid" } },
    { $unwind: "$lines" },
    { $group: { _id: "$lines.productId", totalQuantity: { $sum: "$lines.quantity" } } },
    { $sort: { totalQuantity: -1, _id: 1 } },
    { $limit: 5 },
  ])
  .toArray();
```

## Explication

- `$match` garde seulement les commandes `paid`, avant tout calcul.
- `$unwind: "$lines"` éclate les lignes : un document par ligne de commande.
- `$group` regroupe par `lines.productId` et additionne les `quantity` (`$sum`). On compte des **quantités** vendues, pas des lignes, donc pas de `$sum: 1`.
- `$sort: { totalQuantity: -1 }` trie du plus vendu au moins vendu. L'`_id: 1` départage les ex aequo, ce qui rend la coupure de `$limit` déterministe.
- L'ordre des étapes compte : `$limit` vient après `$sort`, sinon on garderait 5 produits pris au hasard.

## Résultat attendu sur le jeu de données

Dans cet ordre :

| _id | totalQuantity | Détail (lignes `paid`) |
|---|---|---|
| product-2 | 8 | 2 + 1 + 5 |
| product-3 | 7 | 3 + 4 |
| product-1 | 4 | 1 + 1 + 2 |

Le seed ne contient que 3 produits. Le test ajoute donc des commandes `paid` sur product-4 à product-7, pour vérifier que la limite renvoie exactement 5 produits triés.

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test top-produits-vendus/solution.test.ts
```
