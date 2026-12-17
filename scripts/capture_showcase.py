from __future__ import annotations

import json
import os
import signal
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

from showcase_fixtures import (
    PROPERTY_ID,
    alert_payloads,
    element_payloads,
    indicator_payloads,
    property_payload,
    terrain_payload,
)

ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIR = ROOT / "apps" / "web" / "public" / "showcase"
BASE_URL = "http://127.0.0.1:4173"
VIEWPORT = {"width": 1440, "height": 1000}
CAPTURES = [
    ("perimetro", f"/propriedades/11111111-1111-4111-8111-111111111111?view=painel", ".workspace-split__map"),
    ("elementos", f"/propriedades/11111111-1111-4111-8111-111111111111?view=painel", 'section[aria-labelledby="areas-title"]'),
    ("desenho", f"/propriedades/11111111-1111-4111-8111-111111111111?view=painel", ".workspace-split__drawing"),
    ("camadas", f"/propriedades/11111111-1111-4111-8111-111111111111?view=painel", ".workspace"),
    ("analise", f"/propriedades/11111111-1111-4111-8111-111111111111?view=analise", ".workspace-panel"),
    ("observacoes", f"/propriedades/11111111-1111-4111-8111-111111111111/recomendacoes", ".recommendations-page"),
    ("exportacao", f"/propriedades/11111111-1111-4111-8111-111111111111?view=analise", ".report-document"),
]


def chromium_executable() -> str | None:
    configured = os.environ.get("CHROME_PATH")
    if configured:
        return configured
    cache = Path.home() / ".cache" / "ms-playwright"
    candidates = sorted(
        cache.glob("chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell")
    )
    if candidates:
        return str(candidates[-1])
    for name in ("google-chrome", "chromium", "chromium-browser"):
        found = shutil.which(name)
        if found:
            return found
    return None


def wait_for_server() -> None:
    deadline = time.monotonic() + 60
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(BASE_URL, timeout=2) as response:
                if response.status == 200:
                    return
        except (urllib.error.URLError, TimeoutError):
            time.sleep(0.5)
    raise RuntimeError("Servidor de desenvolvimento não respondeu em 60 segundos.")


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env["API_PROXY_TARGET"] = "http://localhost:8000"
    process = subprocess.Popen(
        [
            "npm",
            "--prefix",
            str(ROOT / "apps" / "web"),
            "run",
            "dev",
            "--",
            "--host",
            "127.0.0.1",
            "--port",
            "4173",
            "--strictPort",
        ],
        cwd=ROOT,
        start_new_session=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        env=env,
    )
    try:
        wait_for_server()
        aborted: list[str] = []
        with sync_playwright() as playwright:
            launch_options = {"headless": True}
            executable = chromium_executable()
            if executable:
                launch_options["executable_path"] = executable
            browser = playwright.chromium.launch(**launch_options)
            context = browser.new_context(
                viewport=VIEWPORT,
                device_scale_factor=1,
                service_workers="block",
            )
            context.add_init_script(
                'sessionStorage.setItem("agrodigital.token", "simulado");'
            )

            def api_response(path: str) -> object | None:
                property_path = f"/api/v1/properties/{PROPERTY_ID}"
                if path == "/api/v1/properties":
                    return [property_payload()]
                if path == property_path:
                    return property_payload()
                if path == f"{property_path}/elements":
                    return element_payloads()
                if path == f"{property_path}/terrain":
                    return terrain_payload()
                if path == f"{property_path}/indicators":
                    return indicator_payloads()
                if path == f"{property_path}/alerts":
                    return alert_payloads()
                return None

            def serve_api(route) -> None:
                print(f"[serve_api] Intercepted: {route.request.url}")
                parsed = urlparse(route.request.url)
                payload = api_response(parsed.path)
                if payload is None:
                    route.fulfill(
                        status=200,
                        content_type="application/json",
                        body="[]",
                    )
                    return
                route.fulfill(
                    status=200,
                    content_type="application/json",
                    body=json.dumps(payload, ensure_ascii=False),
                )

            def block_external(route) -> None:
                parsed = urlparse(route.request.url)
                if parsed.scheme in {"data", "blob"} or parsed.netloc == "127.0.0.1:4173":
                    route.continue_()
                    return
                print(f"[block_external] Blocking: {route.request.url}")
                aborted.append(f"{parsed.scheme}://{parsed.netloc}")
                route.abort()

            page = context.new_page()
            print("[setup] Page created")

            # Use request interception via page.on("request") instead of route handlers
            # This is more reliable for API mocking
            async def handle_request(request):
                url = request.url
                if "/api/v1/properties/" in url and PROPERTY_ID in url:
                    print(f"[MOCK_API] Intercepting: {url}")
                    parsed = urlparse(url)
                    payload = api_response(parsed.path)
                    if payload is None:
                        payload = []
                    body = json.dumps(payload, ensure_ascii=False)
                    # We can't fulfill from here directly, need to use route
                    # But we can abort and let route handle it? No.
                    # Instead, let's use route handlers for the actual mocking
                    pass
            
            def serve_api(route) -> None:
                print(f"[serve_api] Intercepted: {route.request.url}")
                parsed = urlparse(route.request.url)
                payload = api_response(parsed.path)
                if payload is None:
                    route.fulfill(status=200, content_type="application/json", body="[]")
                    return
                route.fulfill(status=200, content_type="application/json", body=json.dumps(payload, ensure_ascii=False))
            
            def block_external(route) -> None:
                parsed = urlparse(route.request.url)
                if parsed.scheme in {"data", "blob"} or parsed.netloc == "127.0.0.1:4173":
                    route.continue_()
                    return
                aborted.append(f"{parsed.scheme}://{parsed.netloc}")
                route.abort()
            
            # Use multiple string patterns for API routes
            page.route("**/api/v1/properties/**", serve_api)
            page.route("**/api/**", serve_api)
            print(f"[setup] Registered API string patterns")
            
            def block_external(route) -> None:
                parsed = urlparse(route.request.url)
                if parsed.scheme in {"data", "blob"} or parsed.netloc == "127.0.0.1:4173":
                    route.continue_()
                    return
                aborted.append(f"{parsed.scheme}://{parsed.netloc}")
                route.abort()
            
            page.route("**/*", block_external)
            
            # Add a catch-all to log ALL requests
            def log_all(route) -> None:
                print(f"[ROUTE] {route.request.method} {route.request.url}")
                route.continue_()
            page.route("**/*", log_all)

            for slug, route, selector in CAPTURES:
                page.goto(f"{BASE_URL}{route}", wait_until="domcontentloaded")
                if slug in ("perimetro", "camadas"):
                    sat_btn = page.locator('button:has-text("Satélite")').first
                    if sat_btn.count() > 0:
                        sat_btn.click()
                        page.wait_for_timeout(2500)
                target = page.locator(selector).first
                target.wait_for(state="visible", timeout=30000)
                page.evaluate(
                    """(selector) => {
                        const element = document.querySelector(selector);
                        if (element) {
                            window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 20);
                        }
                    }""",
                    selector,
                )
                page.wait_for_timeout(900)
                box = target.bounding_box()
                if box is None:
                    raise RuntimeError(f"Sem caixa visível para {selector}.")
                x = max(0.0, box["x"])
                y = max(0.0, box["y"])
                clip = {
                    "x": x,
                    "y": y,
                    "width": min(box["width"], VIEWPORT["width"] - x),
                    "height": min(box["height"], VIEWPORT["height"] - y),
                }
                destination = OUTPUT_DIR / f"{slug}.png"
                page.screenshot(path=str(destination), clip=clip)
                print(f"{slug}: {destination.stat().st_size} bytes, {clip}")

            browser.close()
        unique_aborted = sorted(set(aborted))
        print(f"requisições externas abortadas: {len(unique_aborted)} domínio(s)")
        for domain in unique_aborted:
            print(f"  {domain}")
    finally:
        try:
            os.killpg(os.getpgid(process.pid), signal.SIGTERM)
            process.wait(timeout=10)
        except (ProcessLookupError, subprocess.TimeoutExpired):
            if process.poll() is None:
                os.killpg(os.getpgid(process.pid), signal.SIGKILL)
                process.wait(timeout=10)


if __name__ == "__main__":
    main()