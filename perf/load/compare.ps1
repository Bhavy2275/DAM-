$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot\..\..").Path
if ((git -C $root branch --show-current) -ne 'perf/audit-20261218'){throw 'Wrong branch'}
$a=Join-Path $env:TEMP damperf20261218
if ((docker port dam-perf-20261218 5432/tcp) -ne '127.0.0.1:55438'){throw 'Unexpected container'}
if(Get-ChildItem "$a\server" -Force -Filter '.env*'){throw 'Expected isolated copy'}
Copy-Item "$PSScriptRoot\paired.cjs","$root\perf\baseline.json" "$a\perf"
$pw=(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' dam-perf-20261218 | Where-Object {$_ -like 'POSTGRES_PASSWORD=*'}).Split('=')[1]
if($pw -notmatch '^[0-9a-f]{32}$'){throw 'Local fixture missing'}
$env:DATABASE_URL="postgresql://postgres:$pw@127.0.0.1:55438/postgres"
Push-Location "$a\server"
try{
  foreach($i in 'clients','products'){
    git -C $root show "77fbe59:server/routes/$i.js" > "routes/old-$i.js"
    if($LASTEXITCODE){throw 'Missing original files'}
  }
  $start=(Get-Content ..\perf\paired.jsonl -ErrorAction SilentlyContinue | Measure-Object).Count
  foreach($v in 'original','current','current','original'){
    node --expose-gc ../perf/paired.cjs $v
    if($LASTEXITCODE){throw 'Paired measurement failed'}
  }
  Get-Content ..\perf\paired.jsonl | Select-Object -Skip $start | Set-Content "$PSScriptRoot\paired.jsonl"
}finally{
  Pop-Location
  Remove-Item Env:DATABASE_URL
}
