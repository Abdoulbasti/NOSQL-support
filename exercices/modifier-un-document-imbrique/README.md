# Modifier un document imbriqué

## Énoncé

Le produit `product-1` contient `stock: { quantity: 12, reserved: 3, warehouse: "PAR" }` et on veut seulement passer `quantity` à 8.
Un développeur propose `updateOne({ _id: "product-1" }, { $set: { stock: { quantity: 8 } } })`.
(a) Quel document obtient-on ? (b) Corriger la requête pour conserver `reserved` et `warehouse`.

## (a) Document obtenu avec la requête du développeur

`reserved` et `warehouse` sont **perdus** : tout le sous-document `stock` est remplacé par `{ quantity: 8 }`. Le reste du document ne change pas.

```js
{
  _id: "product-1",
  name: "Laptop Pro 14",
  variants: [
    { color: "black", price: 1499, stock: 0 },
    { color: "silver", price: 1899, stock: 12 },
  ],
  stock: { quantity: 8 },
}
```

## (b) Requête finale corrigée

```ts
await collection.updateOne(
  { _id: "product-1" },
  { $set: { "stock.quantity": 8 } },
);
```

## Explication

- `$set: { champ: valeur }` remplace la **valeur entière** de `champ`.
- Avec `{ stock: { quantity: 8 } }`, le champ ciblé est `stock`. Le nouvel objet écrase donc l'ancien sous-document, et `reserved` et `warehouse` disparaissent.
- Avec la notation pointée `"stock.quantity"`, le champ ciblé est `quantity` *à l'intérieur* de `stock`. Seule cette valeur change, et les champs voisins sont conservés.
- Les autres champs du document (`name`, `variants`) ne sont touchés dans aucun des deux cas, car `$set` ne modifie que les champs qu'on lui donne.
- Bonus : avec une collection typée `Collection<Product>`, TypeScript refuse la requête du développeur (`TS2739`, `reserved` et `warehouse` manquent). Typer ses documents permet de repérer ce bug avant l'exécution.

## Résultat attendu sur le jeu de données

- Requête corrigée : `matchedCount: 1`, `modifiedCount: 1`, et `product-1.stock` vaut `{ quantity: 8, reserved: 3, warehouse: "PAR" }`.
- Les 4 autres produits (`product-2` à `product-5`) sont inchangés.

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test modifier-un-document-imbrique/solution.test.ts
```
