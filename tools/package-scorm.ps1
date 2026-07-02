$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot

$worlds = @(
  @{
    Dir = "mundo-1"
    Html = "turtle_code_quest_v13_3_frente_corregido_html5.html"
    Zip = "turtle_code_quest_v13_3_frente_corregido_scorm12.zip"
    Identifier = "turtle-code-quest-mundo-1"
    Title = "Turtle Code Quest Mundo 1"
  },
  @{
    Dir = "mundo-2"
    Html = "turtle_code_quest_67_101_v8_15_frente_corregido_html5.html"
    Zip = "turtle_code_quest_67_101_v8_15_frente_corregido_scorm12.zip"
    Identifier = "turtle-code-quest-mundo-2"
    Title = "Turtle Code Quest Mundo 2"
  },
  @{
    Dir = "mundo-2-1"
    Html = "turtle_code_quest_2_1_if_misiones_html5.html"
    Zip = "turtle_code_quest_2_1_if_misiones_scorm12.zip"
    Identifier = "turtle-code-quest-mundo-2-1"
    Title = "Turtle Code Quest Mundo 2.1 IF Misiones"
  },
  @{
    Dir = "mundo-3"
    Html = "turtle_code_quest_102_136_v5_11_frente_corregido_html5.html"
    Zip = "turtle_code_quest_102_136_v5_11_frente_corregido_scorm12.zip"
    Identifier = "turtle-code-quest-mundo-3"
    Title = "Turtle Code Quest Mundo 3"
  }
)

function New-Manifest {
  param(
    [string]$Identifier,
    [string]$Title,
    [string]$Html
  )

  return @"
<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="$Identifier" version="1.0"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="org1">
    <organization identifier="org1">
      <title>$Title</title>
      <item identifier="item1" identifierref="res1">
        <title>$Title</title>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="res1" type="webcontent" adlcp:scormtype="sco" href="index.html">
      <file href="index.html" />
      <file href="styles.css" />
      <file href="game.js" />
      <file href="$Html" />
    </resource>
  </resources>
</manifest>
"@
}

foreach ($world in $worlds) {
  $dir = Join-Path $root $world.Dir
  $stage = Join-Path ([System.IO.Path]::GetTempPath()) ("tcq_scorm_" + [System.Guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $stage | Out-Null

  try {
    foreach ($file in @("index.html", "styles.css", "game.js", $world.Html)) {
      $source = Join-Path $dir $file
      if (-not (Test-Path $source)) {
        throw "No existe el archivo requerido para SCORM: $source"
      }
      Copy-Item -LiteralPath $source -Destination $stage
    }

    $manifest = New-Manifest -Identifier $world.Identifier -Title $world.Title -Html $world.Html
    Set-Content -Path (Join-Path $stage "imsmanifest.xml") -Value $manifest -Encoding UTF8

    $zipPath = Join-Path $dir $world.Zip
    if (Test-Path $zipPath) {
      Remove-Item -LiteralPath $zipPath -Force
    }

    Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zipPath -Force
    Write-Host "$($world.Dir): SCORM actualizado -> $($world.Zip)"
  }
  finally {
    if (Test-Path $stage) {
      Remove-Item -LiteralPath $stage -Recurse -Force
    }
  }
}
