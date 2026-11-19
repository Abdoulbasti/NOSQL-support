import type { Collection } from "mongodb";

export interface CommandLine {
  productId: string;
  categoryId: string;
  quantity: number;
  unitPrice: number;
}

// Pas de `_id` déclaré : MongoDB génère un ObjectId à l'insertion, ce qui est
// le type d'_id par défaut du driver.
export interface Command {
  customer: {
    id: string;
    name: string;
  };
  status: "paid" | "pending" | "cancelled";
  createdAt: Date;
  lines: CommandLine[];
}

export interface ProductSales {
  _id: string;
  totalQuantity: number;
}

/**
 * Les 5 produits les plus vendus sur les commandes "paid", du plus vendu au
 * moins vendu.
 */
export function topSellingProducts(
  commands: Collection<Command>,
): Promise<ProductSales[]> {
  return commands
    .aggregate<ProductSales>([
      // On filtre d'abord : seules les commandes payées comptent.
      { $match: { status: "paid" } },
      // On éclate les lignes de commande : un document par ligne.
      { $unwind: "$lines" },
      {
        // On regroupe par produit et on additionne les quantités vendues.
        $group: {
          _id: "$lines.productId",
          totalQuantity: { $sum: "$lines.quantity" },
        },
      },
      // Tri décroissant (-1) sur la quantité. L'_id sert à départager les
      // ex aequo, pour que la coupure de $limit soit toujours la même.
      { $sort: { totalQuantity: -1, _id: 1 } },
      // $limit APRÈS $sort, sinon on garderait 5 produits quelconques.
      { $limit: 5 },
    ])
    .toArray();
}
