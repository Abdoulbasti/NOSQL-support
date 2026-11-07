# Créer et utiliser un index

## Énoncé

On recherche les produits d'une catégorie avec `products.find({ "categories.id": "accessories" })`.
1. Créer un index sur le champ du filtre ; 2. relancer la recherche ; 3. vérifier avec `explain()` que MongoDB utilise l'index.

## Requête finale

```ts
// 1. Index sur le champ utilisé par le filtre
await products.createIndex({ "categories.id": 1 }); // => "categories.id_1"

// 2. La recherche, inchangée
await products.find({ "categories.id": "accessories" }).toArray();

// 3. Vérification du plan
const explain = await products
  .find({ "categories.id": "accessories" })
  .explain("executionStats");
// explain.queryPlanner.winningPlan contient un IXSCAN { indexName: "categories.id_1" }
// explain.executionStats.totalDocsExamined === 3
```

## Explication

- Sans index, MongoDB fait un `COLLSCAN` : il lit les 5 documents pour en garder 3.
- `createIndex({ "categories.id": 1 })` indexe le chemin pointé du filtre (`1` = ordre ascendant). Comme `categories` est un tableau, l'index est **multikey** : il contient une entrée par élément du tableau.
- La requête elle-même ne change pas : c'est le planificateur qui choisit l'index.
- Avec l'index, le plan gagnant devient `IXSCAN` (lecture de l'index) puis `FETCH` (lecture des documents trouvés), et seuls les 3 documents concernés sont lus.
- `explain("executionStats")` exécute vraiment la requête et donne `totalDocsExamined`. On cherche `IXSCAN` en parcourant le plan récursivement (`findStages`), car sa forme change entre le moteur classique (`winningPlan.inputStage`) et SBE (`winningPlan.queryPlan…`).

## Résultat attendu sur le jeu de données

| | Plan gagnant | totalDocsExamined | Résultat |
|---|---|---|---|
| Avant l'index | `COLLSCAN` | 5 | product-2, product-3, product-5 |
| Après l'index | `FETCH` ← `IXSCAN` (`categories.id_1`) | 3 | product-2, product-3, product-5 |

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test creer-et-utiliser-un-index/solution.test.ts
```
