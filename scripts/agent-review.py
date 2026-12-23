#!/usr/bin/env python3
"""
Agente de revisão automatizada para AgroDigital Twin.

Executa verificações de qualidade, lint, testes e validações de arquitetura.
"""

import subprocess
import sys
from pathlib import Path
from typing import List, Tuple


def run_command(cmd: List[str], cwd: Path = None) -> Tuple[bool, str]:
    """Executa um comando e retorna (sucesso, output)."""
    try:
        result = subprocess.run(
            cmd,
            cwd=cwd,
            capture_output=True,
            text=True,
            timeout=120
        )
        return result.returncode == 0, result.stdout + result.stderr
    except subprocess.TimeoutExpired:
        return False, "Timeout"
    except Exception as e:
        return False, str(e)


def check_web_lint(project_root: Path) -> Tuple[bool, str]:
    """Verifica lint do frontend."""
    print("🔍 Verificando lint do frontend...")
    success, output = run_command(
        ["npm", "--prefix", "apps/web", "run", "lint"],
        cwd=project_root
    )
    return success, output


def check_web_typecheck(project_root: Path) -> Tuple[bool, str]:
    """Verifica tipagem do frontend."""
    print("🔍 Verificando tipagem do frontend...")
    success, output = run_command(
        ["npm", "--prefix", "apps/web", "run", "typecheck"],
        cwd=project_root
    )
    return success, output


def check_web_tests(project_root: Path) -> Tuple[bool, str]:
    """Executa testes do frontend."""
    print("🔍 Executando testes do frontend...")
    success, output = run_command(
        ["npm", "--prefix", "apps/web", "run", "test", "--", "--run"],
        cwd=project_root
    )
    return success, output


def check_web_build(project_root: Path) -> Tuple[bool, str]:
    """Verifica build do frontend."""
    print("🔍 Verificando build do frontend...")
    success, output = run_command(
        ["npm", "--prefix", "apps/web", "run", "build"],
        cwd=project_root
    )
    return success, output


def check_api_lint(project_root: Path) -> Tuple[bool, str]:
    """Verifica lint do backend."""
    print("🔍 Verificando lint do backend...")
    success, output = run_command(
        ["make", "lint"],
        cwd=project_root
    )
    return success, output


def check_api_tests(project_root: Path) -> Tuple[bool, str]:
    """Executa testes do backend."""
    print("🔍 Executando testes do backend...")
    success, output = run_command(
        ["cd", "apps/api", "&&", "uv", "run", "pytest", "-x", "-q"],
        cwd=project_root
    )
    return success, output


def check_docker_compose(project_root: Path) -> Tuple[bool, str]:
    """Verifica configuração do Docker Compose."""
    print("🔍 Verificando Docker Compose...")
    success, output = run_command(
        ["docker", "compose", "-f", "infra/docker-compose.yml", "config", "-q"],
        cwd=project_root
    )
    return success, output


def check_dead_code(project_root: Path) -> Tuple[bool, str]:
    """Verifica código morto potencial."""
    print("🔍 Verificando código morto potencial...")
    # Verifica imports não utilizados em arquivos TypeScript
    success, output = run_command(
        ["npm", "--prefix", "apps/web", "run", "lint"],
        cwd=project_root
    )
    return success, output


def check_architecture_rules(project_root: Path) -> Tuple[bool, str]:
    """Verifica regras de arquitetura básicas."""
    print("🔍 Verificando regras de arquitetura...")
    issues = []

    # Verifica se há lógica de domínio em routers
    routers_dir = project_root / "apps/api/src/agrodigital/routers"
    if routers_dir.exists():
        for router_file in routers_dir.glob("*.py"):
            if router_file.name == "__init__.py":
                continue
            content = router_file.read_text()
            # Procura por operações de banco de dados diretas em routers (deveriam estar em services)
            if "session.add(" in content or "session.commit(" in content:
                issues.append(f"{router_file.name}: Possível lógica de domínio no router (session.add/commit)")

    # Verifica se há lógica de UI em componentes de apresentação
    components_dir = project_root / "apps/web/src/components"
    if components_dir.exists():
        for comp_file in components_dir.glob("*.tsx"):
            content = comp_file.read_text()
            # Procura por chamadas de API diretas em componentes (deveriam usar hooks)
            if "fetch(" in content and "api" in content.lower():
                issues.append(f"{comp_file.name}: Possível chamada de API direta no componente")

    output = "\n".join(issues) if issues else "Nenhum problema de arquitetura detectado"
    return len(issues) == 0, output


def main():
    project_root = Path(__file__).parent.parent
    print(f"🚀 Iniciando revisão automatizada do AgroDigital Twin em {project_root}")
    print("=" * 60)

    checks = [
        ("Web Lint", check_web_lint),
        ("Web TypeCheck", check_web_typecheck),
        ("Web Tests", check_web_tests),
        ("Web Build", check_web_build),
        ("API Lint", check_api_lint),
        ("API Tests", check_api_tests),
        ("Docker Compose", check_docker_compose),
        ("Architecture Rules", check_architecture_rules),
    ]

    results = []
    for name, check_fn in checks:
        try:
            success, output = check_fn(project_root)
            results.append((name, success, output))
            status = "✅ PASSOU" if success else "❌ FALHOU"
            print(f"  {status}: {name}")
            if not success and output:
                print(f"    Output: {output[:500]}...")
        except Exception as e:
            results.append((name, False, str(e)))
            print(f"  ❌ ERRO: {name} - {e}")

    print("\n" + "=" * 60)
    print("📊 RESUMO DA REVISÃO")
    print("=" * 60)

    passed = sum(1 for _, success, _ in results if success)
    total = len(results)

    for name, success, _ in results:
        status = "✅" if success else "❌"
        print(f"  {status} {name}")

    print(f"\nTotal: {passed}/{total} verificações passaram")

    if passed == total:
        print("\n🎉 Todas as verificações passaram!")
        return 0
    else:
        print(f"\n⚠️  {total - passed} verificação(ões) falharam.")
        return 1


if __name__ == "__main__":
    sys.exit(main())