import type { ElementSelectionMode } from "@/components/MapCanvas";

export type ElementCategory = {
  slug: string;
  label: string;
  selectionMode: ElementSelectionMode;
};

export const elementCategories: ElementCategory[] = [
  { slug: "casa", label: "Casa", selectionMode: "point" },
  { slug: "lago", label: "Lago", selectionMode: "polygon" },
  { slug: "lavoura", label: "Lavoura", selectionMode: "polygon" },
  { slug: "curral", label: "Curral", selectionMode: "point" }
];

export const elementCategoryColors: Record<string, string> = {
  casa: "#1D2A22",
  lago: "#2E5D43",
  lavoura: "#7EA36A",
  curral: "#C08A2E"
};

export function findElementCategory(slug: string | undefined): ElementCategory | undefined {
  return elementCategories.find((category) => category.slug === slug);
}
