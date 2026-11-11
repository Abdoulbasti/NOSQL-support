# Filtrer et projeter

## Énoncé

À partir de la collection `commands`, récupérer les commandes au statut `paid` créées depuis le 2026-09-01, avec `aggregate([...])`.
Chaque résultat contient uniquement `{ commandId: string; customerId: string; linesCount: number }`.

## Requête finale

```ts
await commands
  .aggregate([
    {
      $match: {
        status: "paid",
        createdAt: { $gte: new Date("2026-09-01T00:00:00Z") },
      },
    },
    {
      $project: {
        _id: 0,
        commandId: { $toString: "$_id" },
        customerId: "$customer.id",
        linesCount: { $size: "$lines" },
      },
    },
  ])
  .toArray();
```

## Explication

- `$match` filtre d'abord (statut et date), pour que la suite du pipeline ne traite que les documents utiles.
- On utilise `$gte` car « depuis le 2026-09-01 » inclut ce jour. La borne est minuit UTC, comme les dates du seed.
- `$project` construit la forme de sortie. `_id` est inclus par défaut, il faut donc l'exclure avec `_id: 0`.
- `$toString: "$_id"` convertit l'ObjectId en `string` hexadécimale, et `commandId` reste égal à l'`_id` d'origine.
- `"$customer.id"` lit un champ imbriqué : le `$` signifie « valeur du champ ».
- `$size: "$lines"` renvoie le nombre d'éléments du tableau `lines`, sous forme de `number`.

## Résultat attendu sur le jeu de données

4 commandes, ordre indifférent (`commandId` = ObjectId généré à l'insertion, en chaîne) :

| customerId | linesCount | createdAt (origine) |
|---|---|---|
| customer-1 | 2 | 2026-09-01T10:00Z (incluse, borne) |
| customer-2 | 1 | 2026-09-03T14:30Z |
| customer-3 | 3 | 2026-09-06T16:20Z |
| customer-1 | 1 | 2026-09-10T11:45Z |

Sont exclues : la commande `paid` du 2026-08-28, la commande `pending` et la commande `cancelled`.

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test filtrer-et-projeter/solution.test.ts
```
