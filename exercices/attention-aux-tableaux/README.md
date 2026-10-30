# Attention aux tableaux

## Énoncé

Un produit a un tableau `variants` (`{ color, price, stock }`).
Trouver les produits qui ont **une même variante** à moins de 1600 € **et** avec du stock disponible.

## Requête finale

```ts
await products
  .find({
    variants: {
      $elemMatch: {
        price: { $lt: 1600 },
        stock: { $gt: 0 },
      },
    },
  })
  .toArray();
```

## Explication (et le piège)

- La requête naïve `{ "variants.price": { $lt: 1600 }, "variants.stock": { $gt: 0 } }` est fausse.
- Sur un tableau, MongoDB évalue chaque condition pointée **séparément** : il lui suffit qu'*une* variante ait un prix < 1600 et qu'*une* variante, éventuellement une autre, ait du stock.
- C'est le cas de Laptop Pro 14 : la variante black coûte 1499 € mais a 0 en stock, et la variante silver a 12 en stock mais coûte 1899 €. La requête naïve le renvoie quand même.
- `$elemMatch` oblige **le même élément** du tableau à vérifier toutes les conditions.
- Règle à retenir : dès que **plusieurs** conditions portent sur les éléments d'un même tableau, il faut `$elemMatch`.

## Résultat attendu sur le jeu de données

| _id | name | variante qui satisfait les deux conditions |
|---|---|---|
| product-2 | Laptop Air 13 | black, 1299 €, stock 8 |
| product-5 | Laptop Essential | gray, 1599 €, stock 3 |

La requête naïve renvoie en plus `product-1` (Laptop Pro 14), à tort.

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test attention-aux-tableaux/solution.test.ts
```
