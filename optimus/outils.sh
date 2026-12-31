# [Atlas] A0 : met dans le PATH le node et le pnpm que demande package.json. À charger depuis la racine : . optimus/outils.sh
version() { sed -nE "s/^ *\"$1\": \"(pnpm@)?([0-9.]+)\".*/\2/p" package.json | head -1; }
npx_bin=$(npx -y -p "node@$(version node)" -p "pnpm@$(version packageManager)" -c "node -p process.env.PATH.split(';')[0]" | tr -d '\r')
[ -n "$npx_bin" ] || { echo "node et pnpm introuvables (npx a échoué)."; exit 1; }
npx_bin=$(cygpath -u "$npx_bin")
# Le lanceur node de npx ne marche pas sous Git Bash : le nôtre appelle node.exe directement.
notre_bin=$(cygpath -u "$(git rev-parse --absolute-git-dir)")/optimus-bin
mkdir -p "$notre_bin"
printf '#!/bin/sh\nexec "%s" "$@"\n' "$npx_bin/../node/bin/node.exe" >"$notre_bin/node"
export PATH="$notre_bin:$npx_bin:$PATH"
# Sans l'app mobile ni le site de T3, que nous ne compilons pas. Si le dossier a été déplacé, pnpm refait node_modules :
# sans question, sinon la fenêtre attendrait une réponse.
installer() {
  pnpm install --frozen-lockfile --config.confirmModulesPurge=false --reporter=append-only --filter @t3tools/monorepo --filter @t3tools/desktop... \
    --filter t3... --filter @t3tools/web... --filter @t3tools/scripts... --filter @t3tools/task-cache... \
    --filter @t3tools/oxlint-plugin-t3code...
}
