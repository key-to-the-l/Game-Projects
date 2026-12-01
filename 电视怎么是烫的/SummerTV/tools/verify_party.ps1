param([Parameter(Mandatory=$true)][string]$Godot)
$ErrorActionPreference='Stop'
$project=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
[void][IO.Directory]::CreateDirectory((Join-Path $project '.testlogs'))
$pset=@()
try{
 foreach($n in @('host','one','two')){
  $log=Join-Path $project ('.testlogs/party-peer-'+$n+'.log')
  $args0=@('--headless','--path','.', '--log-file',('"{0}"' -f $log),'--script','res://tests/link_party.gd','--',$n)
  $p=Start-Process -FilePath $Godot -WorkingDirectory $project -WindowStyle Hidden -ArgumentList $args0 -PassThru
  $pset+=$p
  if($n -eq 'host'){Start-Sleep -Milliseconds 650}
 }
 for($i=0;$i -lt 3;$i++){
  if(-not $pset[$i].WaitForExit(35000)){throw 'network test timeout'}
  $log=Join-Path $project ('.testlogs/party-peer-'+@('host','one','two')[$i]+'.log')
  Get-Content -Encoding utf8 $log -Tail 2
  if($pset[$i].ExitCode -ne 0 -or -not (Select-String $log -Pattern 'PASS:') -or (Select-String $log -Pattern 'FAIL:|^ERROR:|SCRIPT ERROR')){throw "See $log"}
 }
}finally{foreach($p in $pset){if(-not $p.HasExited){$p.Kill()}}}
