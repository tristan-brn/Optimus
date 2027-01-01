#!/usr/bin/env bash
# [Atlas] A0 : fait entrer une nouvelle version de T3 Code dans la branche optimus. Voir OPTIMUS.md.
# Tout se passe dans un dossier à part (../t3code-maj) : Optimus peut rester ouvert.
#   bash optimus/maj-depuis-t3.sh [<version>]   fusionne la dernière version stable de T3, ou celle donnée
#   bash optimus/maj-depuis-t3.sh --finir       après résolution des conflits : installe, termine la fusion, vérifie
#   bash optimus/maj-depuis-t3.sh --integrer    fait avancer la branche optimus ; n'envoie rien sur GitHub
# Codes de sortie : 0 fait ou déjà à jour, 2 conflits à résoudre, 1 erreur.
set -euo pipefail
principal=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
wt="$(dirname "$principal")/t3code-maj"
branche=optimus-maj
arret() { echo "$*"; exit 1; }
conflits() { git -C "$wt" diff --name-only --diff-filter=U; }
en_fusion() { git -C "$wt" rev-parse -q --verify MERGE_HEAD >/dev/null; }

finir() {
  cd "$wt"
  if [ -n "$(conflits)" ]; then echo "Conflits à résoudre dans $wt, puis git add :"; conflits; exit 2; fi
  . optimus/outils.sh
  if en_fusion; then
    git describe --tags --exact-match MERGE_HEAD 2>/dev/null >optimus/base-t3.txt || git rev-parse MERGE_HEAD >optimus/base-t3.txt
  fi
  installer || arret "L'installation des dépendances a échoué dans $wt."
  git add -A
  # Contrôlé par le crochet de T3 : corriger ce qu'il refuse, jamais --no-verify.
  if en_fusion; then git commit -q --no-edit; elif ! git diff --cached --quiet; then git commit -q -m "Corrections après la mise à jour de T3"; fi ||
    arret "Commit refusé : corriger dans $wt, puis relancer --finir."
  bash optimus/verifier.sh || arret "Vérifications en échec : corriger dans $wt, puis relancer --finir."
  git rev-parse HEAD >"$(git rev-parse --absolute-git-dir)/optimus-verifie"
  echo "T3 $(cat optimus/base-t3.txt) est fusionné et vérifié dans $wt. L'essayer, puis --integrer."
}

integrer() {
  [ -d "$wt" ] || arret "Aucune mise à jour en cours."
  [ -z "$(git -C "$wt" status --porcelain)" ] || arret "Mise à jour pas terminée dans $wt : --finir d'abord."
  [ "$(git -C "$wt" rev-parse HEAD)" = "$(cat "$(git -C "$wt" rev-parse --absolute-git-dir)/optimus-verifie" 2>/dev/null)" ] ||
    arret "La mise à jour n'a pas passé les vérifications : --finir d'abord."
  git -C "$principal" merge -q --ff-only "$branche" ||
    arret "La branche optimus a bougé entre-temps : dans $wt, git merge optimus, puis --finir et --integrer."
  echo "Optimus repose sur T3 $(cat "$principal/optimus/base-t3.txt"). Quitter Optimus et le rouvrir : il se recompile tout seul."
}

case "${1:-}" in --finir | --integrer) ;; -*) arret "Option inconnue : $1" ;; esac
if [ "${1:-}" != --finir ]; then
  [ "$(git -C "$principal" branch --show-current)" = optimus ] || arret "$principal doit être sur la branche optimus."
  [ -z "$(git -C "$principal" status --porcelain)" ] || arret "$principal a des changements pas encore enregistrés (commit) : les enregistrer d'abord."
fi
case "${1:-}" in
  --finir) [ -d "$wt" ] || arret "Aucune mise à jour en cours."; finir; exit ;;
  --integrer) integrer; exit ;;
esac

cd "$principal"
git config core.longpaths true
git config rerere.enabled true # retient chaque résolution de conflit
git remote get-url upstream >/dev/null 2>&1 || git remote add upstream https://github.com/pingdotgg/t3code.git
# Téléchargement léger, comme origin et atlas : sinon git contrôle tout l'historique de T3 pendant des heures.
git config remote.upstream.promisor true
git config remote.upstream.partialclonefilter blob:none
git remote set-url --push upstream DISABLED
git fetch -q upstream --tags
cible=${1:-$(git tag -l 'v[0-9]*' | grep -v -- '-' | sort -V | tail -1)}
git rev-parse -q --verify "$cible^{commit}" >/dev/null || arret "Version introuvable : $cible"

git worktree prune
if [ ! -d "$wt" ]; then
  git worktree add -q -B "$branche" "$wt" optimus
else
  [ -z "$(git -C "$wt" status --porcelain)" ] || arret "Une mise à jour est déjà en cours dans $wt : --finir."
  # Sinon une mise à jour pas encore intégrée : la suivante s'enchaîne dessus.
  if git merge-base --is-ancestor "$branche" optimus; then git -C "$wt" checkout -q -B "$branche" optimus; fi
fi
if git merge-base --is-ancestor "$cible" "$branche"; then echo "Déjà à jour : Optimus contient $cible."; exit 0; fi
sauvegarde="optimus-avant-maj-$(date +%Y%m%d-%H%M%S)"
git tag "$sauvegarde" optimus
echo "Sauvegarde : tag $sauvegarde. Fusion de $(git rev-list --count "$branche..$cible") commits de T3 $cible."

cd "$wt"
git merge --no-ff --no-commit -m "Mise à jour depuis T3 $cible" "$cible" || en_fusion || arret "La fusion n'a pas pu commencer."
# Le lockfile suit toujours T3.
git checkout "$cible" -- pnpm-lock.yaml
finir
