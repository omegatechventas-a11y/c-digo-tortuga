$ErrorActionPreference = "Stop"

$script = Join-Path $PSScriptRoot "verify-level-solutions.js"
$bundledNode = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"

if (Test-Path $bundledNode) {
  & $bundledNode $script
  exit $LASTEXITCODE
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue

if ($nodeCmd) {
  & $nodeCmd.Source $script
  exit $LASTEXITCODE
}

Write-Error "No se encontro Node.js. Instala Node o ejecuta la prueba con una ruta explicita a node.exe."
