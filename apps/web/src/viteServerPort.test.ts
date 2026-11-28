import { afterEach, describe, expect, it, vi } from "vitest";
import config from "../vite.config";

type ViteConfig = {
  server?: {
    port?: number;
    strictPort?: boolean;
    proxy?: Record<string, { target: string; changeOrigin?: boolean }>;
  };
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("configuração do Vite", () => {
  it("usa a porta 3002 com strictPort", () => {
    const server = (config as ViteConfig).server;

    expect(server?.port).toBe(3002);
    expect(server?.strictPort).toBe(true);
  });

  it("faz proxy de /api para a API local por padrão", () => {
    const server = (config as ViteConfig).server;

    expect(server?.proxy?.[("/api")]?.target).toBe("http://localhost:18100");
  });

  it("aceita API_PROXY_TARGET como alvo do proxy", async () => {
    vi.stubEnv("API_PROXY_TARGET", "http://api.exemplo.test:9000");
    vi.resetModules();
    const { default: configured } = await import("../vite.config");

    expect((configured as ViteConfig).server?.proxy?.[("/api")]?.target).toBe(
      "http://api.exemplo.test:9000"
    );
  });
});
