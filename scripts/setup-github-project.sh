#!/usr/bin/env bash
set -euo pipefail

OWNER="${OWNER:-kfrural}"
REPO="${REPO:-AgroDigital-Twin}"
PROJECT_OWNER="${PROJECT_OWNER:-@me}"
PROJECT_TITLE="${PROJECT_TITLE:-AgroDigital Twin}"
REPO_SLUG="$OWNER/$REPO"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CSV_FILE="${CSV_FILE:-$ROOT_DIR/docs/project/issues.csv}"

OPTION_COLORS=("GRAY" "GREEN" "BLUE" "YELLOW" "RED")

STATUS_OPTIONS=("Backlog" "Pronto" "Em Andamento" "Revisão" "Concluído")
PRIORITY_OPTIONS=("Alta" "Média" "Baixa")
AREA_OPTIONS=("Backend" "Frontend" "Dados" "Geo" "Docs")
PHASE_OPTIONS=("MVP" "V2" "V3")

LABELS=(
  'area:backend|1D76DB|Trabalho no backend e na API'
  'area:frontend|0E8A16|Trabalho na interface web'
  'area:dados|5319E7|Ingestao processamento e indicadores'
  'area:geo|0052CC|Geometrias mapas e analise espacial'
  'area:docs|0075CA|Documentacao e criterios de aceite'
  'fase:mvp|C2E0C6|Entrega do primeiro produto utilizavel'
  'fase:v2|BFDADC|Evolucao apos validacao inicial'
  'fase:v3|D4C5F9|Ampliacao e piloto em campo'
  'prioridade:alta|B60205|Bloqueante ou necessario na proxima entrega'
  'prioridade:media|FBCA04|Importante mas nao bloqueante'
  'prioridade:baixa|0E8A16|Pode esperar proxima entrega'
  'tipo:bug|D73A4A|Comportamento incorreto ou regressao'
  'tipo:tarefa|84B6F4|Unidade de trabalho implementavel'
  'tipo:epico|6F42C1|Agrupamento de tarefas relacionadas'
)

MILESTONES=(
  'M1-Fundacao|PostGIS autenticacao mapa e perimetro'
  'M2-Interpretacao|Imagens indices sugestoes e validacao'
  'M3-Gestao|Cadastros perfil inventario e painel inicial'
  'M4-Inteligencia|Clima indicadores alertas e analises'
  'M5-Qualidade|CI testes integracao e documentacao'
  'M6-Piloto|Validacao em propriedades de Minas Gerais'
)

fail() {
  printf 'ERRO: %s\n' "$*" >&2
  exit 1
}

warn() {
  printf 'AVISO: %s\n' "$*" >&2
}

for command_name in gh jq; do
  command -v "$command_name" >/dev/null 2>&1 || fail "$command_name nao encontrado no PATH"
done

gh auth status >/dev/null 2>&1 || fail "gh nao esta autenticado; execute gh auth login"
[[ -f "$CSV_FILE" ]] || fail "CSV nao encontrado: $CSV_FILE"
gh repo view "$REPO_SLUG" --json nameWithOwner >/dev/null || fail "repositorio inacessivel: $REPO_SLUG"

PROJECT_NUMBER="$(gh project list --owner "$OWNER" --limit 100 --format json \
  --jq ".projects[] | select(.title == \"$PROJECT_TITLE\") | .number" | head -n 1 || true)"

if [[ -z "$PROJECT_NUMBER" ]]; then
  PROJECT_NUMBER="$(gh project create --owner "$OWNER" --title "$PROJECT_TITLE" --format json --jq .number)"
  printf 'Projeto criado: %s (#%s)\n' "$PROJECT_TITLE" "$PROJECT_NUMBER"
else
  printf 'Projeto existente reutilizado: %s (#%s)\n' "$PROJECT_TITLE" "$PROJECT_NUMBER"
fi

PROJECT_URL="https://github.com/users/$OWNER/projects/$PROJECT_NUMBER"

PROJECT_QUERY="$(cat <<'GRAPHQL'
query($number: Int!) {
  viewer {
    projectV2(number: $number) {
      id
      fields(first: 100) {
        nodes {
          ... on ProjectV2Field { id name dataType }
          ... on ProjectV2SingleSelectField { id name options { id name } }
        }
      }
      views(first: 100) { nodes { id name } }
      items(first: 100) {
        nodes {
          id
          content { ... on Issue { url } }
          fieldValues(first: 20) {
            nodes {
              ... on ProjectV2ItemFieldSingleSelectValue {
                name
                field {
                  ... on ProjectV2Field { name }
                  ... on ProjectV2SingleSelectField { name }
                }
              }
            }
          }
        }
      }
    }
  }
}
GRAPHQL
)"

load_project() {
  PROJECT_JSON="$(gh api graphql -f query="$PROJECT_QUERY" -F number="$PROJECT_NUMBER")"
  PROJECT_ID="$(jq -r '.data.viewer.projectV2.id' <<<"$PROJECT_JSON")"
  [[ -n "$PROJECT_ID" && "$PROJECT_ID" != "null" ]] || fail "nao foi possivel carregar o projeto #$PROJECT_NUMBER"
}

load_project

field_id() {
  jq -r --arg name "$1" '.data.viewer.projectV2.fields.nodes[] | select(.name == $name) | .id' <<<"$PROJECT_JSON" | head -n 1
}

option_id() {
  jq -r --arg field "$1" --arg option "$2" \
    '.data.viewer.projectV2.fields.nodes[] | select(.name == $field) | .options[]? | select(.name == $option) | .id' \
    <<<"$PROJECT_JSON" | head -n 1
}

options_json() {
  local first=1
  local index=0
  printf '['
  for option in "$@"; do
    [[ $first -eq 1 ]] || printf ','
    first=0
    printf '{"name":"%s","color":"%s","description":"Opcao %s"}' \
      "$option" "${OPTION_COLORS[$index]}" "$option"
    index=$((index + 1))
  done
  printf ']'
}

ensure_field() {
  local name="$1"
  shift
  local id
  id="$(field_id "$name")"
  if [[ -z "$id" ]]; then
    local query='mutation($projectId: ID!, $name: String!, $options: [ProjectV2SingleSelectFieldOptionInput!]!) { createProjectV2Field(input: {projectId: $projectId, dataType: SINGLE_SELECT, name: $name, singleSelectOptions: $options}) { clientMutationId } }'
    payload="$(jq -nc --arg query "$query" --arg projectId "$PROJECT_ID" --arg name "$name" \
      --argjson options "$(options_json "$@")" \
      '{query: $query, variables: {projectId: $projectId, name: $name, options: $options}}')"
    gh api graphql --input - <<<"$payload" >/dev/null || fail "falha ao criar campo $name"
    load_project
    id="$(field_id "$name")"
  fi

  if [[ -z "$(option_id "$name" "${1}")" ]]; then
    local query='mutation($fieldId: ID!, $options: [ProjectV2SingleSelectFieldOptionInput!]!) { updateProjectV2Field(input: {fieldId: $fieldId, singleSelectOptions: $options}) { clientMutationId } }'
    payload="$(jq -nc --arg query "$query" --arg fieldId "$id" \
      --argjson options "$(options_json "$@")" \
      '{query: $query, variables: {fieldId: $fieldId, options: $options}}')"
    gh api graphql --input - <<<"$payload" >/dev/null || warn "nao foi possivel ajustar opcoes do campo $name"
    load_project
  fi
}

ensure_field Status "${STATUS_OPTIONS[@]}"
ensure_field Prioridade "${PRIORITY_OPTIONS[@]}"
ensure_field Área "${AREA_OPTIONS[@]}"
ensure_field Fase "${PHASE_OPTIONS[@]}"

VIEW_ID="$(jq -r '.data.viewer.projectV2.views.nodes[] | select(.name == "Kanban") | .id' <<<"$PROJECT_JSON" | head -n 1)"
if [[ -z "$VIEW_ID" ]]; then
  query='mutation($projectId: ID!) { createProjectV2View(input: {projectId: $projectId, name: "Kanban", layout: BOARD_LAYOUT}) { clientMutationId } }'
  gh api graphql -f query="$query" -F projectId="$PROJECT_ID" >/dev/null || warn "nao foi possivel criar a view Kanban"
  load_project
  VIEW_ID="$(jq -r '.data.viewer.projectV2.views.nodes[] | select(.name == "Kanban") | .id' <<<"$PROJECT_JSON" | head -n 1)"
fi

while IFS= read -r default_view_id; do
  [[ -n "$default_view_id" ]] || continue
  gh api graphql -f query='mutation($viewId: ID!) { deleteProjectV2View(input: {viewId: $viewId}) { clientMutationId } }' \
    -F viewId="$default_view_id" >/dev/null || warn "nao foi possivel remover view padrao"
done < <(jq -r --arg keep "$VIEW_ID" \
  '.data.viewer.projectV2.views.nodes[] | select(.id != $keep and (.name | test("^View [0-9]+$"))) | .id' \
  <<<"$PROJECT_JSON")

if [[ -n "$VIEW_ID" ]]; then
  STATUS_FIELD_ID="$(field_id Status)"
  query='mutation($viewId: ID!, $fieldIds: [ID!]!) { updateProjectV2View(input: {viewId: $viewId, layout: BOARD_LAYOUT, configuration: {visibleFieldIds: $fieldIds}}) { clientMutationId } }'
  gh api graphql -f query="$query" -F viewId="$VIEW_ID" \
    -F "fieldIds[]=$STATUS_FIELD_ID" \
    -F "fieldIds[]=$(field_id Prioridade)" \
    -F "fieldIds[]=$(field_id Área)" \
    -F "fieldIds[]=$(field_id Fase)" >/dev/null \
    || warn "nao foi possivel ajustar a configuracao da view Kanban"
fi

for entry in "${LABELS[@]}"; do
  IFS='|' read -r name color description <<<"$entry"
  gh api -X POST "repos/$REPO_SLUG/labels" \
    -f name="$name" -f color="$color" -f description="$description" >/dev/null 2>&1 || true
done

for entry in "${MILESTONES[@]}"; do
  IFS='|' read -r title description <<<"$entry"
  found="$(gh api "repos/$REPO_SLUG/milestones?state=all&per_page=100" \
    --jq ".[] | select(.title == \"$title\") | .number" 2>/dev/null | head -n 1 || true)"
  if [[ -z "$found" ]]; then
    gh api -X POST "repos/$REPO_SLUG/milestones" \
      -f title="$title" -f description="$description" -f state=open >/dev/null
  fi
done

ISSUES_JSON="$(gh issue list --repo "$REPO_SLUG" --state all --limit 100 --json number,title,url)"

milestone_for() {
  local number=$((10#${1#AGD-}))
  if (( number <= 10 )); then printf 'M1-Fundacao'
  elif (( number <= 17 )); then printf 'M2-Interpretacao'
  elif (( number <= 24 )); then printf 'M3-Gestao'
  elif (( number <= 30 )); then printf 'M4-Inteligencia'
  elif (( number <= 34 )); then printf 'M5-Qualidade'
  else printf 'M6-Piloto'
  fi
}

issue_url_for() {
  jq -r --arg id "$1" '.[] | select(.title | startswith($id + " ")) | .url' <<<"$ISSUES_JSON" | head -n 1
}

item_id_for() {
  jq -r --arg url "$1" '.data.viewer.projectV2.items.nodes[] | select(.content.url == $url) | .id' \
    <<<"$PROJECT_JSON" | head -n 1
}

status_for() {
  jq -r --arg id "$1" \
    '.data.viewer.projectV2.items.nodes[] | select(.id == $id) | [.fieldValues.nodes[] | select(.field.name == "Status") | .name] | first // "Backlog"' \
    <<<"$PROJECT_JSON" | head -n 1
}

set_fields() {
  local item_id="$1" issue_id="$2" area="$3" prioridade="$4" fase="$5" status="${6:-Backlog}"
  local status_field priority_field area_field phase_field
  local status_option priority_option area_option phase_option
  status_field="$(field_id Status)"
  priority_field="$(field_id Prioridade)"
  area_field="$(field_id Área)"
  phase_field="$(field_id Fase)"
  status_option="$(option_id Status "$status")"
  priority_option="$(option_id Prioridade "$prioridade")"
  area_option="$(option_id Área "$area")"
  phase_option="$(option_id Fase "$fase")"

  if [[ -z "$status_field" || -z "$priority_field" || -z "$area_field" || -z "$phase_field" ]]; then
    warn "campos do projeto incompletos para $issue_id"
    return 0
  fi

  local query='mutation($projectId: ID!, $itemId: ID!, $statusField: ID!, $priorityField: ID!, $areaField: ID!, $phaseField: ID!) { a: updateProjectV2ItemFieldValue(input: {projectId: $projectId, itemId: $itemId, fieldId: $statusField, value: {singleSelectOptionId: "__STATUS__"}}) { clientMutationId } b: updateProjectV2ItemFieldValue(input: {projectId: $projectId, itemId: $itemId, fieldId: $priorityField, value: {singleSelectOptionId: "__PRIORITY__"}}) { clientMutationId } c: updateProjectV2ItemFieldValue(input: {projectId: $projectId, itemId: $itemId, fieldId: $areaField, value: {singleSelectOptionId: "__AREA__"}}) { clientMutationId } d: updateProjectV2ItemFieldValue(input: {projectId: $projectId, itemId: $itemId, fieldId: $phaseField, value: {singleSelectOptionId: "__PHASE__"}}) { clientMutationId } }'
  query="${query//__STATUS__/$status_option}"
  query="${query//__PRIORITY__/$priority_option}"
  query="${query//__AREA__/$area_option}"
  query="${query//__PHASE__/$phase_option}"

  gh api graphql -f query="$query" \
    -F projectId="$PROJECT_ID" -F itemId="$item_id" \
    -F statusField="$status_field" -F priorityField="$priority_field" \
    -F areaField="$area_field" -F phaseField="$phase_field" >/dev/null \
    || warn "nao foi possivel preencher os campos de $issue_id"
}

created=0
reused=0
without_item=0

while IFS=',' read -r id titulo corpo labels_csv area prioridade fase || [[ -n "$id" ]]; do
  [[ -z "$id" || "$id" == "id" ]] && continue

  issue_url="$(issue_url_for "$id")"
  is_new=0
  if [[ -z "$issue_url" ]]; then
    args=(--repo "$REPO_SLUG" --title "$id - $titulo" --body "$corpo" --milestone "$(milestone_for "$id")")
    IFS=';' read -r -a issue_labels <<<"$labels_csv"
    for label in "${issue_labels[@]}"; do
      [[ -n "$label" ]] && args+=(--label "$label")
    done
    issue_url="$(gh issue create "${args[@]}")"
    ISSUES_JSON="$(gh issue list --repo "$REPO_SLUG" --state all --limit 100 --json number,title,url)"
    is_new=1
    created=$((created + 1))
  else
    reused=$((reused + 1))
  fi

  item_id="$(item_id_for "$issue_url")"
  if [[ -z "$item_id" ]]; then
    node_id="$(gh api "repos/$REPO_SLUG/issues/$(jq -r --arg url "$issue_url" '.[] | select(.url == $url) | .number' <<<"$ISSUES_JSON")" --jq .node_id)"
    query='mutation($projectId: ID!, $contentId: ID!) { addProjectV2ItemById(input: {projectId: $projectId, contentId: $contentId}) { item { id } } }'
    item_id="$(gh api graphql -f query="$query" -F projectId="$PROJECT_ID" -F contentId="$node_id" --jq '.data.addProjectV2ItemById.item.id' 2>/dev/null || true)"
    if [[ -z "$item_id" ]]; then
      warn "issue $id nao pôde ser adicionada ao projeto"
      without_item=$((without_item + 1))
      continue
    fi
  fi

  status_to_set="Backlog"
  if [[ "$is_new" -eq 0 ]]; then
    status_to_set="$(status_for "$item_id")"
  fi
  set_fields "$item_id" "$id" "$area" "$prioridade" "$fase" "$status_to_set"
  sleep 0.2
done < "$CSV_FILE"

printf '\nResumo\n'
printf 'Projeto: %s\n' "$PROJECT_TITLE"
printf 'URL: %s\n' "$PROJECT_URL"
printf 'Issues criadas: %d\n' "$created"
printf 'Issues reutilizadas: %d\n' "$reused"
printf 'Issues sem item no projeto: %d\n' "$without_item"
