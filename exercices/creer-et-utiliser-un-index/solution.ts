import type { Collection, Document, Filter } from "mongodb";

export interface Category {
  id: string;
  name: string;
}

export interface Product {
  _id: string;
  name: string;
  price: number;
  categories: Category[];
}

// Le filtre de l'énoncé, partagé par la recherche et par explain() pour que
// l'on analyse exactement la même requête.
const ACCESSORIES: Filter<Product> = { "categories.id": "accessories" };

/**
 * 1. Crée un index sur le champ utilisé par le filtre.
 * Renvoie le nom de l'index créé ("categories.id_1").
 */
export function createCategoryIndex(
  products: Collection<Product>,
): Promise<string> {
  // Index simple, ascendant (1), sur le chemin pointé du filtre. `categories`
  // est un tableau : MongoDB crée un index MULTIKEY, avec une entrée par
  // élément du tableau (la Souris verticale y figure sous "accessories" et
  // sous "ergonomics").
  return products.createIndex({ "categories.id": 1 });
}

/**
 * 2. La recherche de l'énoncé, inchangée : c'est MongoDB qui choisit d'utiliser
 * l'index s'il existe.
 */
export function findAccessories(
  products: Collection<Product>,
): Promise<Product[]> {
  return products.find(ACCESSORIES).toArray();
}

/**
 * 3. Plan d'exécution de la même recherche.
 */
export function explainFindAccessories(
  products: Collection<Product>,
): Promise<Document> {
  // Le mode "executionStats" exécute réellement la requête et ajoute les
  // compteurs (totalDocsExamined, totalKeysExamined…) au plan gagnant.
  return products.find(ACCESSORIES).explain("executionStats");
}

/**
 * Parcourt récursivement un plan d'explain() et renvoie toutes les étapes dont
 * `stage` vaut la valeur demandée (ex. "IXSCAN", "COLLSCAN").
 * La forme du plan varie selon le moteur : en moteur classique, on a
 * winningPlan.inputStage, et en SBE, winningPlan.queryPlan.inputStage. On ne
 * code donc aucun chemin en dur.
 */
export function findStages(node: unknown, stage: string): Document[] {
  if (typeof node !== "object" || node === null) {
    return [];
  }
  // Object.values couvre aussi bien les objets que les tableaux (inputStages).
  const children = Object.values(node).flatMap((child) =>
    findStages(child, stage),
  );
  const current = node as Document;
  return current.stage === stage ? [current, ...children] : children;
}
