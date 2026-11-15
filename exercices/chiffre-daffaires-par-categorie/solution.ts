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

export interface CategoryRevenue {
  _id: string;
  revenue: number;
}

/**
 * Chiffre d'affaires par catégorie, sur les commandes "paid" uniquement.
 */
export function revenueByCategory(
  commands: Collection<Command>,
): Promise<CategoryRevenue[]> {
  return commands
    .aggregate<CategoryRevenue>([
      // $match en premier : on ne garde que les commandes payées, avant tout
      // calcul. Les commandes pending et cancelled ne comptent pas dans le CA.
      { $match: { status: "paid" } },
      // $unwind produit un document par ligne de commande. Une commande de
      // 3 lignes devient 3 documents, avec un seul objet dans `lines`.
      { $unwind: "$lines" },
      {
        // $group regroupe les lignes par catégorie (_id = la clé de groupe).
        $group: {
          _id: "$lines.categoryId",
          // Revenu d'une ligne = quantité × prix unitaire ($multiply), et
          // $sum additionne ces revenus pour chaque catégorie.
          revenue: {
            $sum: { $multiply: ["$lines.quantity", "$lines.unitPrice"] },
          },
        },
      },
    ])
    .toArray();
}
