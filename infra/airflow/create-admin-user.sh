#!/usr/bin/env bash
set -euo pipefail

username="${AIRFLOW_ADMIN_USERNAME:?AIRFLOW_ADMIN_USERNAME é obrigatório}"
password="${AIRFLOW_ADMIN_PASSWORD:?AIRFLOW_ADMIN_PASSWORD é obrigatório}"
users_json="$(airflow users list -o json)"

create_user() {
  airflow users create \
    --username "$username" \
    --firstname "${AIRFLOW_ADMIN_FIRSTNAME:-Kf}" \
    --lastname "${AIRFLOW_ADMIN_LASTNAME:-Rural}" \
    --email "${AIRFLOW_ADMIN_EMAIL:-kfrural@example.invalid}" \
    --role "${AIRFLOW_ADMIN_ROLE:-Admin}" \
    --password "$password"
}

exists="$(python3 -c 'import json, os, sys; users = json.load(sys.stdin); print("yes" if any(user.get("username") == os.environ["AIRFLOW_ADMIN_USERNAME"] for user in users) else "no")' <<<"$users_json")" || exit 1

if [[ "$exists" == "yes" ]]; then
  airflow users delete --username "$username" >/dev/null
fi

create_user
