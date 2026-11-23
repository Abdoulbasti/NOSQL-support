# Choisir une structure

## Énoncé

Choisir une structure Valkey pour chacun de ces 6 besoins : le nombre de vues d'un produit, les champs d'une session, les 20 derniers produits consultés, savoir si un utilisateur est connecté, le classement des produits les plus consultés et le cache d'une fiche produit complète.

## Réponse

Toutes les clés sont préfixées `choisir-une-structure:`, et `…` désigne ce préfixe dans le tableau.

| Besoin | Structure | Commandes | Pourquoi |
|---|---|---|---|
| 1. Nombre de vues d'un produit | String (entier) | `INCR …product:product-1:views` | `INCR` est atomique et crée la clé à 0 : pas de lecture-calcul-écriture côté appli, donc aucune vue perdue en concurrence. |
| 2. Champs d'une session | Hash | `HSET …session:abc userId user-1 cartId cart-42` / `HGETALL` / `HGET` | Plusieurs champs sous une seule clé : on lit ou modifie un champ sans réécrire toute la session. |
| 3. 20 derniers produits consultés | List | `LPUSH …user:user-1:recently-viewed product-25` puis `LTRIM … 0 19` / `LRANGE … 0 -1` | Liste ordonnée : `LPUSH` met le plus récent en tête et `LTRIM` borne la taille à 20. |
| 4. Utilisateur connecté ? | String avec TTL | `SET …user:user-1:online 1 EX 60` / `EXISTS` | La présence de la clé vaut « connecté ». Le TTL l'efface tout seul si le client ne la renouvelle plus (crash, fermeture d'onglet). |
| 5. Produits les plus consultés | Sorted Set | `ZINCRBY …products:most-viewed 1 product-b` / `ZRANGE … 0 2 REV WITHSCORES` | Le Sorted Set reste trié par score à chaque écriture, ce qui donne un top N direct, sans tri côté appli. |
| 6. Cache d'une fiche produit | String JSON avec TTL | `SET …cache:product:product-3 '{"_id":…}' EX 300` / `GET` | La fiche est lue et écrite d'un bloc (un seul `GET`). Le TTL limite la durée pendant laquelle le cache peut être périmé. |

## Explication

- On choisit la structure d'après la manière dont la donnée est **lue et modifiée**, pas d'après sa forme.
- Compteur (1) et classement (5) : on utilise des commandes atomiques côté serveur (`INCR`, `ZINCRBY`), et jamais `GET` puis `SET` côté appli.
- Session (2) et fiche (6) : les deux sont des objets. On prend un Hash si l'on accède à un champ à la fois, et une String JSON si l'on lit tout d'un bloc pour la mettre en cache.
- Connecté (4), alternative : un **Set** `online-users` avec `SADD`, `SISMEMBER` et `SREM`. Il permet de lister ou de compter les connectés (`SMEMBERS`, `SCARD`), mais un membre ne peut pas avoir de TTL : il faut faire `SREM` à la déconnexion, et en cas de crash l'utilisateur resterait « connecté ».

## Résultat attendu (vérifié par le test)

1. `TYPE` = `string`, et 3 `INCR` donnent `3`.
2. `TYPE` = `hash`, et `HGETALL` renvoie exactement `{ userId, cartId, locale }`.
3. `TYPE` = `list`. Après 25 consultations, `LRANGE 0 -1` contient 20 éléments, de `product-25` à `product-6`.
4. `TYPE` = `string`, `EXISTS` = 1 et `0 < TTL ≤ 60`.
5. `TYPE` = `zset`, et le classement vaut `product-b` (5), `product-a` (3), `product-c` (1).
6. `TYPE` = `string`, la fiche relue avec `JSON.parse` est identique à la fiche écrite, et `0 < TTL ≤ 300`.

## Lancer ce test seul

Depuis `exercices/` :

```sh
docker compose run --rm app npx tsx --test choisir-une-structure/solution.test.ts
```
