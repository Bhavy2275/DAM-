param([ValidateSet(100,500,1000)][int]$Users=100,[switch]$Fast)
if($Fast -and $Users -ne 500){throw "Only 500 for the additional test"}
$mode=if($Fast){"fast"}else{"paced"}
$id=if($Fast){"fast-$Users"}else{"$Users"}
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot\..\..").Path
if ((git -C $root branch --show-current) -ne 'perf/audit-20261218') {throw 'Wrong branch'}
$a=Join-Path $env:TEMP damperf20261218
if ((docker port dam-perf-20261218 5432/tcp) -ne '127.0.0.1:55438'){throw 'Unexpected container'}
if(Get-ChildItem "$a\server" -Force -Filter '.env*'){throw 'Expected isolated copy'}
$exe=Get-ChildItem "$a\k6bin" -Recurse -Filter k6.exe
if(!$exe -or $exe.Count -ne 1){throw 'Missing verified local k6 binary'}
Copy-Item "$PSScriptRoot\*.cjs","$PSScriptRoot\scenario.js" "$a\perf"
foreach($f in 'index.js','routes\products.js','routes\clients.js','routes\quotations.js','lib\prisma.js','middleware\auth.js'){
  if((Get-FileHash "$a\server\$f").Hash -ne (Get-FileHash "$root\server\$f").Hash){throw "Stale copy $f"}
}
$pw=(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' dam-perf-20261218 | Where-Object {$_ -like 'POSTGRES_PASSWORD=*'}).Split('=')[1]
if($pw -notmatch '^[0-9a-f]{32}$'){throw 'Local fixture missing'}
$env:DATABASE_URL="postgresql://postgres:$pw@127.0.0.1:55438/postgres"
Push-Location "$a\server"
try{
  $start=Get-Date
  node --expose-gc ..\perf\drive.cjs $Users $exe.FullName $mode 1> "$a\load-$id.log"
  $exit=$LASTEXITCODE
  Get-Content "$a\load-$id.log" -Tail 1
  foreach($f in "k6-$id.json","server-$id.json"){
    if((Test-Path "..\perf\$f") -and (Get-Item "..\perf\$f").LastWriteTime -gt $start){
      Copy-Item "..\perf\$f" $PSScriptRoot
    }
  }
  if($exit){throw 'Load stage stopped'}
  if(!(Test-Path "$PSScriptRoot\k6-$id.json")){throw "Stage aborted before k6 summary. Review the server results."}
  $result=Get-Content "$PSScriptRoot\k6-$id.json" -Raw | ConvertFrom-Json
  $result | Select-Object distinct_users,lists,lookup,http_req_failed | ConvertTo-Json -Compress
}finally{
  Pop-Location
  Remove-Item Env:DATABASE_URL
}
