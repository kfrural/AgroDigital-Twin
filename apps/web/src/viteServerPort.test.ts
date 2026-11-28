import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("configuração do Vite", () => {
  it("usa a porta 3002 no servidor de desenvolvimento", () => {
    const source = readFileSync("vite.config.ts", "utf8");

    expect(source).toMatch(/server:\s*\{\s*port:\s*3002/);
  });
});
