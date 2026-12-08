import type { ElementSelectionMode } from "@/components/MapCanvas";

export type ElementCategory = {
  slug: string;
  label: string;
  selectionMode: ElementSelectionMode;
};

export const elementCategories: ElementCategory[] = [
  { slug: "casa", label: "Casa", selectionMode: "point" },
  { slug: "quintal", label: "Quintal", selectionMode: "polygon" },
  { slug: "lavoura", label: "Lavoura", selectionMode: "polygon" },
  { slug: "curral", label: "Curral", selectionMode: "point" },
  { slug: "pasture-fence", label: "Cercar pasto", selectionMode: "polygon" },
  { slug: "paddock", label: "Piquete", selectionMode: "polygon" },
  { slug: "galpao", label: "Galpão", selectionMode: "point" },
  { slug: "water-point", label: "Ponto de água", selectionMode: "point" },
  { slug: "lago", label: "Lago", selectionMode: "point" },
  { slug: "rio", label: "Rio", selectionMode: "point" },
  { slug: "mina", label: "Mina", selectionMode: "point" },
  { slug: "acude", label: "Açude", selectionMode: "point" },
  { slug: "road", label: "Estrada", selectionMode: "line" }
];

export const elementCategoryColors: Record<string, string> = {
  casa: "#1D2A22",
  quintal: "#b8894a",
  lago: "#2E5D43",
  lavoura: "#7EA36A",
  curral: "#C08A2E",
  galpao: "#8B5A2B",
  "pasture-fence": "#8a6a2f",
  paddock: "#5f8f4e",
  "water-point": "#2f6ea5",
  rio: "#3b82c4",
  mina: "#3aa6a6",
  acude: "#2a8ca0",
  poco: "#2f7f9f",
  road: "#8b6b4a"
};

export function findElementCategory(slug: string | undefined): ElementCategory | undefined {
  return elementCategories.find((category) => category.slug === slug);
}
