#!/usr/bin/env bash
set -euo pipefail

username="${AIRFLOW_ADMIN_USERNAME:?AIRFLOW_ADMIN_USERNAME é obrigatório}"
password="${AIRFLOW_ADMIN_PASSWORD:?AIRFLOW_ADMIN_PASSWORD é obrigatório}"

if airflow users list -o json | python3 -c 'import json, os, sys; sys.exit(0 if any(user.get("username") == os.environ["AIRFLOW_ADMIN_USERNAME"] for user in json.load(sys.stdin)) else 1)'; then
  exit 0
fi

airflow users create \
  --username "$username" \
  --firstname "${AIRFLOW_ADMIN_FIRSTNAME:-Kf}" \
  --lastname "${AIRFLOW_ADMIN_LASTNAME:-Rural}" \
  --email "${AIRFLOW_ADMIN_EMAIL:-kfrural@example.invalid}" \
  --role "${AIRFLOW_ADMIN_ROLE:-Admin}" \
  --password "$password"
