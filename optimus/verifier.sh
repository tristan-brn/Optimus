#!/usr/bin/env bash
# [Atlas] A0 : vérifie qu'aucune de nos fonctions n'a disparu. À passer après une modification et après une mise à jour.
#   bash optimus/verifier.sh            marqueurs, format, lint, types, tests, compilation
#   bash optimus/verifier.sh --rapide   marqueurs et tests ; sans danger quand Optimus est ouvert
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
echec=0
ko() { echo "ÉCHEC : $*"; echec=1; }
marqueur='\[(Atlas|Optimus)\] [AO][0-9]+'

# 1. Chaque marqueur a sa ligne dans le registre, et chaque ligne « en place » a au moins un marqueur.
marques=$(git grep -hoE "$marqueur" -- . ':!OPTIMUS.md' ':!.repos' | grep -oE '[AO][0-9]+$' | sort -u)
lignes=$(grep -E '^\| *[AO][0-9]+ *\|.*\| *en place *\|$' OPTIMUS.md | grep -oE '^\| *[AO][0-9]+' | grep -oE '[AO][0-9]+' | sort -u)
for id in $(comm -23 <(echo "$marques") <(echo "$lignes")); do ko "marqueur $id sans ligne « en place » dans OPTIMUS.md"; done
for id in $(comm -13 <(echo "$marques") <(echo "$lignes")); do ko "$id est « en place » dans OPTIMUS.md mais n'a plus de marqueur dans le code"; done

# 2. Chaque fichier de T3 modifié porte un marqueur. Exceptions : images, et JSON dont chaque ligne changée nomme atlas.
base=$(cat optimus/base-t3.txt)
git rev-parse -q --verify "$base^{commit}" >/dev/null || { echo "Version de T3 introuvable : $base (git fetch upstream --tags)"; exit 1; }
modifies=$(git diff --name-only --diff-filter=d "$base" -- . ':!*.png' ':!*.ico')
while read -r f; do
  case "$f" in
    OPTIMUS.md | optimus/* | */atlas/* | apps/web/src/routeTree.gen.ts) continue ;;
    pnpm-lock.yaml) ko "pnpm-lock.yaml diffère de T3 : git checkout $base -- pnpm-lock.yaml"; continue ;;
    *.json) git diff "$base" -- "$f" | grep -E '^[-+][^-+]' | grep -viq atlas || continue ;;
  esac
  grep -qE "$marqueur" "$f" || ko "$f (fichier de T3) modifié sans marqueur"
done <<<"$modifies"

. optimus/outils.sh

# 3. Nos tests.
git ls-files -z '*atlas/*.test.ts' '*atlas/*.test.tsx' | xargs -0 pnpm exec vp test run --maxWorkers 4 || ko "tests"

# 4. Format, lint, types et compilation. `vp run check` contrôle aussi le site de T3, pas installé ici.
if [ "${1:-}" != "--rapide" ]; then
  journal=$(git rev-parse --absolute-git-dir)
  # Par lots : Windows limite la longueur d'une commande.
  echo "$modifies" | grep -E '\.(ts|tsx|md|json|html|css)$' | xargs -d '\n' -n 60 pnpm exec effect-tsgo vp check >"$journal/optimus-check.log" 2>&1 ||
    ko "format, lint ou types (journal : $journal/optimus-check.log)"
  pnpm exec vp run build:desktop >"$journal/optimus-build.log" 2>&1 || ko "compilation (journal : $journal/optimus-build.log)"
fi

[ $echec = 0 ] && echo "Vérifications OK." || exit 1
