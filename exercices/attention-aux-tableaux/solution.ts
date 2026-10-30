import type { Collection } from "mongodb";

export interface Variant {
  color: string;
  price: number;
  stock: number;
}

export interface Product {
  _id: string;
  name: string;
  variants: Variant[];
}

/**
 * Correction : produits ayant AU MOINS UNE variante à la fois à moins de
 * 1600 € ET en stock.
 */
export function findAffordableInStock(
  products: Collection<Product>,
): Promise<Product[]> {
  return products
    .find({
      // $elemMatch impose que les deux conditions soient vraies pour LE MÊME
      // élément du tableau `variants`.
      variants: {
        $elemMatch: {
          price: { $lt: 1600 }, // « moins de 1600 € » : strictement inférieur
          stock: { $gt: 0 }, // « du stock disponible » : au moins 1 unité
        },
      },
    })
    .toArray();
}

/**
 * Requête naïve, conservée pour démontrer le piège : chaque condition pointée
 * est évaluée séparément sur le tableau. Un produit passe si UNE variante est à
 * moins de 1600 € et si UNE variante (éventuellement une autre) a du stock.
 */
export function findAffordableInStockNaive(
  products: Collection<Product>,
): Promise<Product[]> {
  return products
    .find({
      "variants.price": { $lt: 1600 },
      "variants.stock": { $gt: 0 },
    })
    .toArray();
}
