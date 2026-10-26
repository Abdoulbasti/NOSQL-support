import type { Collection } from "mongodb";

export interface Category {
  id: string;
  name: string;
}

export interface Product {
  _id: string;
  name: string;
  price: number;
  categories: Category[];
  stock: {
    quantity: number;
  };
}

/**
 * Produits de la catégorie "accessories" ayant au moins 20 unités en stock.
 */
export function findAccessoriesInStock(
  products: Collection<Product>,
): Promise<Product[]> {
  return products
    .find({
      // `categories` est un TABLEAU de sous-documents : la notation pointée
      // "categories.id" teste chaque élément, et il suffit qu'UN élément vaille
      // "accessories". Une seule condition porte sur le tableau, donc pas
      // besoin de $elemMatch.
      "categories.id": "accessories",
      // `stock` est un sous-document (pas un tableau) : "stock.quantity" lit
      // directement le champ imbriqué.
      // $gte et non $gt : « au moins 20 » inclut 20 (cas du Dock USB-C).
      "stock.quantity": { $gte: 20 },
    })
    .toArray();
}
