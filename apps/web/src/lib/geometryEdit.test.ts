import { describe, expect, it } from "vitest";
import {
  closeRing,
  extractPolygonRing,
  ringToPolygon,
  validateRing,
  type LngLat
} from "./geometryEdit";

const square: LngLat[] = [
  [-44, -20],
  [-43, -20],
  [-43, -19],
  [-44, -19]
];

describe("Edição de perímetro", () => {
  it("extrai e fecha o anel externo do polígono", () => {
    const polygon = ringToPolygon(square);
    expect(extractPolygonRing(polygon)).toEqual(square);
    expect(closeRing(square)).toEqual([...square, square[0]]);
  });

  it("rejeita perímetros com menos de três vértices", () => {
    expect(validateRing([[-44, -20], [-43, -20]])).toMatch(/3 vértices/);
  });

  it("rejeita coordenadas fora do intervalo válido", () => {
    expect(validateRing([[-200, -20], [-43, -20], [-43, -19]])).toMatch(/limites geográficos/);
  });

  it("rejeita auto-intersecção", () => {
    const bowtie: LngLat[] = [
      [-44, -20],
      [-43, -19],
      [-43, -20],
      [-44, -19]
    ];
    expect(validateRing(bowtie)).toMatch(/auto-intersectar/);
  });

  it("aceita polígono válido", () => {
    expect(validateRing(square)).toBeNull();
  });
});
