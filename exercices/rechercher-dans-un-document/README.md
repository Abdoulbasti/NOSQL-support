# Rechercher dans un document

## Énoncé

Chaque produit a un tableau `categories` (`{ id, name }`) et un sous-document `stock: { quantity }`.
Récupérer les produits de la catégorie `accessories` qui ont **au moins 20** unités en stock.

## Requête finale

```ts
await products
  .find({
    "categories.id": "accessories",
    "stock.quantity": { $gte: 20 },
  })
  .toArray();
```

## Explication

- La notation pointée sert à descendre dans les sous-documents et les tableaux.
- `"categories.id"` : `categories` est un tableau, donc MongoDB teste chaque élément. Il suffit qu'**un** élément ait `id: "accessories"` (la Souris verticale a deux catégories et elle est trouvée).
- `"stock.quantity"` : `stock` est un simple sous-document, et le chemin lit directement `quantity`.
- On utilise `$gte` et non `$gt`, car « au moins 20 » inclut 20 (le Dock USB-C a exactement 20 unités).
- Une seule condition porte sur le tableau, donc `$elemMatch` est inutile ici (voir l'exercice `attention-aux-tableaux`).

## Résultat attendu sur le jeu de données

| _id | name | stock.quantity |
|---|---|---|
| product-2 | Clavier mécanique | 50 |
| product-3 | Souris verticale | 30 |
| product-6 | Dock USB-C | 20 |

Sont exclus : Webcam 4K (accessories, stock 8 < 20), Écran 27 pouces (`screens`) et Laptop Pro 14 (`computers`).

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test rechercher-dans-un-document/solution.test.ts
```
