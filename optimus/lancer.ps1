# [Atlas] A0 : ouvre Optimus (raccourci du Bureau). Si le code a changé depuis la dernière compilation, recompile d'abord
# dans une fenêtre visible. Une compilation ratée remet et ouvre la version d'avant.
param([switch]$Compiler)
$ErrorActionPreference = 'Stop'
# Sans ça, PowerShell lit mal les accents des chemins que git renvoie.
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$racine = Split-Path $PSScriptRoot -Parent
Set-Location $racine
$desktop = "$racine\apps\desktop"
$dossiers = @{ serveur = "$racine\apps\server\dist"; bureau = "$desktop\dist-electron" }

function Start-Optimus {
  Start-Process "$desktop\node_modules\electron\dist\electron.exe" "`"$desktop\dist-electron\main.cjs`"" -WorkingDirectory $desktop
}
function Test-Ouvert {
  [bool](Get-Process electron -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$racine\*" })
}
function Read-Repere($nom) { if (Test-Path "$git\$nom") { (Get-Content "$git\$nom" -Raw).Trim() } }
function Copy-Dossier($de, $vers) {
  robocopy $de $vers /MIR /MT:8 /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "Copie impossible : $de" }
}
# Le contenu du code, pas les commits : enregistrer un changement déjà compilé ne recompile pas.
function Get-Empreinte {
  try {
    $env:GIT_INDEX_FILE = "$git\optimus-index"
    Copy-Item "$git\index" $env:GIT_INDEX_FILE
    git -c core.safecrlf=false add -A
    if ($LASTEXITCODE -ne 0) { throw 'git add' }
    $code = git ls-files -s -- apps/desktop apps/server apps/web packages patches assets package.json pnpm-lock.yaml vite.config.ts ':!*.md' ':!*.test.ts' ':!*.test.tsx'
    if ($LASTEXITCODE -ne 0) { throw 'git ls-files' }
    $sha = [Security.Cryptography.SHA256]::Create()
    [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($code -join "`n")))
  } finally { Remove-Item Env:GIT_INDEX_FILE }
}

# Déjà ouvert : Optimus passe devant, rien ne se compile sous une app en marche.
if (Test-Ouvert) { Start-Optimus; exit }
$git = git rev-parse --absolute-git-dir
$secours = "$git\optimus-secours"
# Un contrôle impossible ne doit pas empêcher d'ouvrir l'app.
try { $empreinte = Get-Empreinte } catch { $empreinte = $null }
$interrompue = Test-Path "$secours\complet"
if (-not $interrompue -and (-not $empreinte -or $empreinte -eq (Read-Repere 'optimus-compile'))) { Start-Optimus; exit }
if (-not $Compiler) {
  Start-Process powershell "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Compiler"
  exit
}

$Host.UI.RawUI.WindowTitle = 'Mise à jour d''Optimus'
$verrou = New-Object Threading.Mutex($false, 'Optimus-compilation')
try { $libre = $verrou.WaitOne(0) } catch [Threading.AbandonedMutexException] { $libre = $true }
if (-not $libre) { exit }
Write-Host "Le code d'Optimus a changé : compilation, environ 3 minutes. L'app s'ouvrira toute seule.`n"
try {
  # Une copie « complet » déjà là vient d'une compilation interrompue : c'est elle, la bonne version.
  if (-not $interrompue) {
    foreach ($nom in $dossiers.Keys) { if (Test-Path $dossiers[$nom]) { Copy-Dossier $dossiers[$nom] "$secours\$nom" } }
    Set-Content "$secours\compile" (Read-Repere 'optimus-compile')
    Set-Content "$secours\complet" ''
  }
  Remove-Item "$git\optimus-compile" -ErrorAction SilentlyContinue

  # Une nouvelle version de T3 convertit la base des conversations, sans retour possible : la copier avant.
  $base = (Get-Content 'optimus\base-t3.txt' -Raw).Trim()
  if ((Read-Repere 'optimus-base-lancee') -ne $base) {
    $copie = Join-Path $env:USERPROFILE '.t3\optimus-avant-maj'
    Write-Host "Nouvelle version de T3 : copie des conversations dans $copie"
    if (Test-Path "$copie-en-cours") { Remove-Item "$copie-en-cours" -Recurse -Force }
    New-Item -ItemType Directory "$copie-en-cours" | Out-Null
    Get-ChildItem (Join-Path $env:USERPROFILE '.t3\userdata') -File | Copy-Item -Destination "$copie-en-cours"
    if (Test-Path $copie) { Remove-Item $copie -Recurse -Force }
    Rename-Item "$copie-en-cours" $copie
  }

  $bash = Join-Path (Split-Path (Split-Path (Get-Command git).Source)) 'bin\bash.exe'
  $lock = (Get-FileHash 'pnpm-lock.yaml').Hash
  if ((Read-Repere 'optimus-installe') -ne $lock) {
    & $bash -c '. optimus/outils.sh && installer'
    if ($LASTEXITCODE -ne 0) { throw "L'installation des dépendances a échoué." }
    Set-Content "$git\optimus-installe" $lock
  }
  # Une installation neuve ne télécharge pas Electron, et l'app ne s'ouvre pas sans lui.
  if (-not (Test-Path "$desktop\node_modules\electron\dist\electron.exe")) {
    & $bash -c '. optimus/outils.sh && cd apps/desktop && pnpm run ensure:electron'
    if ($LASTEXITCODE -ne 0) { throw "L'installation d'Electron a échoué." }
  }
  & $bash -c '. optimus/outils.sh && pnpm exec vp run build:desktop'
  if ($LASTEXITCODE -ne 0) { throw 'La compilation a échoué.' }

  Remove-Item "$secours\complet"
  Set-Content "$git\optimus-base-lancee" $base
  if ($empreinte) { Set-Content "$git\optimus-compile" $empreinte }
  Start-Optimus
} catch {
  Write-Host "`n$($_.Exception.Message)" -ForegroundColor Red
  if (Test-Path "$secours\complet") {
    foreach ($nom in $dossiers.Keys) { if (Test-Path "$secours\$nom") { Copy-Dossier "$secours\$nom" $dossiers[$nom] } }
    Copy-Item "$secours\compile" "$git\optimus-compile"
    Remove-Item "$secours\complet"
  }
  Start-Optimus
  Read-Host "La version d'avant s'ouvre à la place. Copie ce message dans une session Optimus pour le faire corriger, puis Entrée" | Out-Null
  exit 1
} finally { $verrou.ReleaseMutex() }
