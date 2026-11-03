import type { Collection, UpdateResult } from "mongodb";

export interface Variant {
  color: string;
  price: number;
  stock: number;
}

export interface Stock {
  quantity: number;
  reserved: number;
  warehouse: string;
}

export interface Product {
  _id: string;
  name: string;
  variants: Variant[];
  stock: Stock;
}

/**
 * (a) Requête proposée par le développeur, conservée pour montrer le problème.
 */
export function updateQuantityDeveloper(
  products: Collection<Product>,
): Promise<UpdateResult<Product>> {
  return products.updateOne(
    { _id: "product-1" },
    // $set remplace la VALEUR ENTIÈRE du champ qu'on lui donne. Ici, le champ
    // ciblé est `stock` : tout le sous-document devient { quantity: 8 }, et
    // `reserved` et `warehouse` sont perdus.
    // Avec le schéma `Product` typé, TypeScript refuse d'ailleurs cette requête
    // (TS2739 : reserved et warehouse manquent). On garde la requête telle
    // quelle pour démontrer le bug à l'exécution.
    // @ts-expect-error requête volontairement fausse (énoncé)
    { $set: { stock: { quantity: 8 } } },
  );
}

/**
 * (b) Correction : on ne modifie que `stock.quantity`.
 */
export function updateQuantity(
  products: Collection<Product>,
): Promise<UpdateResult<Product>> {
  return products.updateOne(
    // Filtre sur la clé primaire : un seul document est concerné.
    { _id: "product-1" },
    // Notation pointée : la cible de $set est le champ `quantity` À L'INTÉRIEUR
    // de `stock`. Les champs voisins (`reserved`, `warehouse`) ne sont pas
    // touchés.
    { $set: { "stock.quantity": 8 } },
  );
}
