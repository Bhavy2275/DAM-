param([ValidateSet('cold','warm')]$Mode='warm',[int[]]$Sizes=@(100,500,1000),[switch]$Repeat)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot\..\..").Path
if ((git -C $root branch --show-current) -ne 'perf/audit-20261218') {throw 'Wrong branch'}
$a=Join-Path $env:TEMP damperf20261218
if ((docker port dam-perf-20261218 5432/tcp) -ne '127.0.0.1:55438'){throw 'Unexpected container'}
if(Get-ChildItem "$a\server" -Force -Filter '.env*'){throw 'Expected isolated copy'}
$exe=Get-ChildItem "$a\k6bin" -Recurse -Filter k6.exe
if(!$exe -or $exe.Count -ne 1){throw 'Missing verified local k6 binary'}
Copy-Item "$PSScriptRoot\*.cjs","$PSScriptRoot\burst.js" "$a\perf"
foreach($f in 'index.js','routes\products.js','routes\clients.js','routes\quotations.js','lib\prisma.js','middleware\auth.js'){
  $path='server/'+$f.Replace('\','/')
  $expected=git -C $root rev-parse "3684c85:$path"
  if(!$expected -or (git -C $root hash-object --path=$path "$a\server\$f") -ne $expected){throw "Unexpected fixture source $f"}
}
$pw=(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' dam-perf-20261218 | Where-Object {$_ -like 'POSTGRES_PASSWORD=*'}).Split('=')[1]
if($pw -notmatch '^[0-9a-f]{32}$'){throw 'Local fixture missing'}
$env:DATABASE_URL="postgresql://postgres:$pw@127.0.0.1:55438/postgres"
Push-Location "$a\server"
try{
 foreach($n in $Sizes){
   node ..\perf\burst.cjs $n $exe.FullName $Mode 1> "$a\burst-$n.log"
   $exit=$LASTEXITCODE
   Get-Content "$a\burst-$n.log" -Tail 1
   $suffix=if($Repeat){'-repeat'}else{''}
   if($exit -in 0,2){Copy-Item "..\perf\burst-$Mode-$n.json" "$PSScriptRoot\burst-$Mode-$n$suffix.json"}
   if($exit){throw 'Burst stopped. Check errors before further tests.'}
 }
}finally{
 Pop-Location
 Remove-Item Env:DATABASE_URL
}
