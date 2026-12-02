import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = (
    Path(__file__).resolve().parents[2] / "infra" / "airflow" / "create-admin-user.sh"
)

FAKE_AIRFLOW = """#!/usr/bin/env bash
set -euo pipefail
printf '%s\\n' "$*" >> "$AIRFLOW_TEST_LOG"
if [[ "${1:-}" == "users" && "${2:-}" == "list" ]]; then
  if [[ "${AIRFLOW_TEST_EXISTING:-no}" == "yes" ]]; then
    printf '[{"username":"%s","id":42}]\\n' "$AIRFLOW_ADMIN_USERNAME"
  else
    printf '[]\\n'
  fi
fi
"""


class CreateAdminUserTest(unittest.TestCase):
    def run_script(self, *, existing: bool) -> list[str]:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        bin_dir = root / "bin"
        bin_dir.mkdir()
        fake = bin_dir / "airflow"
        fake.write_text(FAKE_AIRFLOW, encoding="utf-8")
        fake.chmod(0o755)
        log = root / "calls.log"
        env = os.environ.copy()
        env["PATH"] = f"{bin_dir}{os.pathsep}{env['PATH']}"
        env["AIRFLOW_TEST_LOG"] = str(log)
        env["AIRFLOW_TEST_EXISTING"] = "yes" if existing else "no"
        env["AIRFLOW_ADMIN_USERNAME"] = "admin"
        env["AIRFLOW_ADMIN_PASSWORD"] = "placeholder"
        subprocess.run(
            ["bash", str(SCRIPT)],
            env=env,
            check=True,
            capture_output=True,
            text=True,
        )
        return log.read_text(encoding="utf-8").splitlines()

    def test_preserves_existing_admin_user(self) -> None:
        calls = self.run_script(existing=True)

        self.assertEqual(calls, ["users list -o json"])

    def test_creates_missing_admin_user(self) -> None:
        calls = self.run_script(existing=False)

        self.assertEqual(
            calls,
            [
                "users list -o json",
                "users create --username admin --firstname Kf --lastname Rural --email kfrural@example.invalid --role Admin --password placeholder",
            ],
        )


if __name__ == "__main__":
    unittest.main()
