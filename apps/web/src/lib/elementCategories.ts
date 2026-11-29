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

export function findElementCategory(slug: string | undefined): ElementCategory | undefined {
  return elementCategories.find((category) => category.slug === slug);
}
