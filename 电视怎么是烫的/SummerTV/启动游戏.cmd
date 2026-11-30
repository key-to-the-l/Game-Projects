@echo off
setlocal
pushd "%~dp0"
powershell -NoProfile -Command "$g=Join-Path ([Environment]::GetFolderPath('Desktop')) 'Godot_v4.7.1-stable_win64.exe'; if (-not (Test-Path -LiteralPath $g)) { $cmd=Get-Command godot -ErrorAction SilentlyContinue; if (-not $cmd) { Write-Host 'Open project.godot in Godot 4.7 to play.'; exit 1 }; $g=$cmd.Source }; Start-Process -FilePath $g -ArgumentList '--path','.' -WorkingDirectory (Get-Location).Path"
if errorlevel 1 pause
popd
