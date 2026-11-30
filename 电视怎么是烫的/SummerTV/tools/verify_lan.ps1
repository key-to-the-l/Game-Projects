param([Parameter(Mandatory=$true)][string]$Godot,[ValidateSet('link_3d','link_actions','link_life','link_afternoon','link_shared')][string[]]$Suite=@('link_3d','link_actions','link_life','link_afternoon','link_shared'))
$ErrorActionPreference='Stop'
$Godot=(Resolve-Path -LiteralPath $Godot).Path
$project=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$logdir=Join-Path $project '.testlogs'
[void][IO.Directory]::CreateDirectory($logdir)
$sock=[Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties()
foreach($name in $Suite){
 if($sock.GetActiveUdpListeners().Port -contains 24781){throw 'UDP 24781 already in use'}
 $children=@()
 try{
  foreach($role in @('host','client')){
   $log=Join-Path $logdir ("master-"+$name+"-"+$role+".log")
   $opts=@('--headless','--path','.', '--log-file',('"{0}"' -f $log),'--script',("res://tests/"+$name+".gd"),'--',$role)
   $p=Start-Process -FilePath $Godot -WorkingDirectory $project -ArgumentList $opts -WindowStyle Hidden -PassThru
   $children+=$p
   if($role -eq 'host'){
    $timer=[Diagnostics.Stopwatch]::StartNew()
    while(-not($sock.GetActiveUdpListeners().Port -contains 24781) -and $timer.Elapsed.TotalSeconds -lt 8 -and -not $p.HasExited){Start-Sleep -Milliseconds 100}
   }
  }
  foreach($i in @(1,0)){
   $p=$children[$i]
   if(-not $p.WaitForExit(35000)){throw "$name peer timeout"}
   $role=@('host','client')[$i]
   $log=Join-Path $logdir ("master-"+$name+"-"+$role+".log")
   Get-Content -Encoding utf8 $log -Tail 2
   if($p.ExitCode -ne 0 -or -not (Select-String -LiteralPath $log -Pattern 'PASS:') -or (Select-String -LiteralPath $log -Pattern 'FAIL:|^ERROR:|SCRIPT ERROR')){throw "See $log"}
  }
 } finally {foreach($p in $children){if(-not $p.HasExited){$p.Kill()}}}
}
