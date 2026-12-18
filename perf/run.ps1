param([switch]$Baseline)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot
if ((git -C $root branch --show-current) -ne 'perf/audit-20261218') { throw 'Wrong branch' }
$a=Join-Path $env:TEMP damperf20261218
if (!(Test-Path "$a\generate\node_modules\prisma\build\index.js")) { throw 'Isolated dependencies missing' }
foreach($d in 'server','client','generate'){
  if(Get-ChildItem "$a\$d" -Force -Filter '.env*'){throw 'Expected isolated environment'}
}
if ((docker port dam-perf-20261218 5432/tcp) -ne '127.0.0.1:55438'){throw 'Unexpected container'}
$pw=(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' dam-perf-20261218 | Where-Object {$_ -like 'POSTGRES_PASSWORD=*'}).Split('=')[1]
if($pw -notmatch '^[0-9a-f]{32}$'){throw 'Local fixture missing'}
$env:DATABASE_URL="postgresql://postgres:$pw@127.0.0.1:55438/postgres"
$env:CHECKPOINT_DISABLE='1'
New-Item -ItemType Directory "$a\perf" -Force | Out-Null
Copy-Item "$PSScriptRoot\*.cjs" "$a\perf" -Force
git -C $root show 036ce90:server/utils/pdfGenerator.js > "$a\perf\original-pdf.js"
if($LASTEXITCODE){throw 'Original PDF source unavailable'}
foreach($dir in 'server\routes','server\utils','client\src'){
  Copy-Item "$root\$dir\*" "$a\$dir" -Recurse -Force
}
Push-Location "$a\generate"
try {
  Copy-Item "$root\server\prisma\schema.prisma" prisma -Force
  npm.cmd run build *> "$a\server-build.log"
  if($LASTEXITCODE){throw 'Prisma generation failed'}
  Set-Location "$a\client"
  npm.cmd run build *> "$a\build"
  if($LASTEXITCODE){throw 'Client build failed'}
  npm.cmd run lint *> "$a\lint"
  Get-Content "$a\lint" -Tail 3
  Set-Location "$a\server"
  npm.cmd test *> "$a\test"
  Write-Output "Placeholder test exit $LASTEXITCODE"
  foreach($test in 'assets','trace','pdf-html'){
    node "../perf/$test.cjs"
    if($LASTEXITCODE){throw "Failed $test"}
  }
  $arguments=@()
  if(!$Baseline){$arguments+= "$PSScriptRoot\baseline.json"}
  node ..\perf\measure.cjs @arguments
  if($LASTEXITCODE){throw 'Measurement failed'}
  $name=if($Baseline){'baseline'}else{'after'}
  if($Baseline -and (Test-Path "$PSScriptRoot\baseline.json")){throw 'Baseline already saved'}
  Copy-Item "$a\perf\result.json" "$PSScriptRoot\$name.json"
} finally {
  Pop-Location
  Remove-Item Env:DATABASE_URL
}
