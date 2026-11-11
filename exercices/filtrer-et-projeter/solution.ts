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

export interface PaidCommandSummary {
  commandId: string;
  customerId: string;
  linesCount: number;
}

/**
 * Commandes au statut "paid" créées depuis le 2026-09-01, réduites à
 * { commandId, customerId, linesCount }.
 */
export function findPaidCommandsSinceSeptember(
  commands: Collection<Command>,
): Promise<PaidCommandSummary[]> {
  return commands
    .aggregate<PaidCommandSummary>([
      {
        // $match en premier : on écarte les documents inutiles le plus tôt
        // possible (et un index sur ces champs serait utilisable).
        $match: {
          status: "paid",
          // « depuis le 2026-09-01 » : la borne est incluse, d'où $gte et
          // non $gt, à partir de minuit UTC (les dates du seed sont en UTC).
          createdAt: { $gte: new Date("2026-09-01T00:00:00Z") },
        },
      },
      {
        // $project construit exactement la forme demandée.
        $project: {
          // _id est inclus par défaut : il faut l'exclure explicitement.
          _id: 0,
          // $toString convertit l'ObjectId en sa chaîne hexadécimale.
          commandId: { $toString: "$_id" },
          // Le "$" lit la valeur d'un champ, ici le champ imbriqué customer.id.
          customerId: "$customer.id",
          // $size compte le nombre d'éléments du tableau `lines`.
          linesCount: { $size: "$lines" },
        },
      },
    ])
    .toArray();
}
