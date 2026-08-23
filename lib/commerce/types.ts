import { z } from "zod";

// Structured product attributes. Every field here is a real, queryable value —
// this is what the match-score and constraint-filter logic runs against, so
// the AI's recommendations are backed by data rather than free-text guesses.
export const ProductAttributesSchema = z
  .object({
    batteryLifeHours: z.number().optional(),
    hasANC: z.boolean().optional(),
    connectivity: z.array(z.string()).optional(), // ["bluetooth", "wired"]
    weightGrams: z.number().optional(),
    sizeInches: z.number().optional(), // e.g. laptop bag / laptop compatibility
    waterResistant: z.boolean().optional(),
    material: z.string().optional(),
    color: z.string().optional(),
    dpi: z.number().optional(), // mice
    switchType: z.string().optional(), // keyboards
    capacityMl: z.number().optional(), // bottles
    displayType: z.string().optional(), // smartwatches
    gpsBuiltIn: z.boolean().optional(),
    useCase: z.array(z.string()).optional(), // ["studying", "gym", "travel"]
  })
  .catchall(z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]));

export type ProductAttributes = z.infer<typeof ProductAttributesSchema>;

export const ProductCategorySchema = z.enum([
  "headphones",
  "keyboards",
  "mice",
  "laptop-bags",
  "running-shoes",
  "sports-accessories",
  "smartwatches",
  "bottles",
  "backpacks",
  "gaming-accessories",
]);
export type ProductCategory = z.infer<typeof ProductCategorySchema>;

// Public, AI/agent-facing shape of a product — never includes `cost` (margin
// data), which stays server-internal for revenue-ranking only.
export interface PublicProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number; // paise
  rating: number;
  ratingCount: number;
  image: string;
  attributes: ProductAttributes;
  tags: string[];
  stock: number;
  compatibleProductIds: string[];
}

// Deterministic search/filter constraints. The AI proposes these after
// interpreting natural language; the backend applies them literally.
export const SearchConstraintsSchema = z.object({
  query: z.string().optional(),
  category: ProductCategorySchema.optional(),
  maxPricePaise: z.number().int().positive().optional(),
  minPricePaise: z.number().int().nonnegative().optional(),
  minBatteryLifeHours: z.number().positive().optional(),
  minRating: z.number().min(0).max(5).optional(),
  requireInStock: z.boolean().optional().default(true),
  useCase: z.string().optional(),
  limit: z.number().int().positive().max(50).optional().default(10),
});
export type SearchConstraints = z.infer<typeof SearchConstraintsSchema>;
