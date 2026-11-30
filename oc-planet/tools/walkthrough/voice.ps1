$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::Female,[System.Speech.Synthesis.VoiceAge]::Adult,0,[Globalization.CultureInfo]::GetCultureInfo('zh-CN'))
$voice.Rate = 1
$folder = Join-Path $PSScriptRoot 'audio'
[void](New-Item -Path $folder -ItemType Directory -Force)
try {
  foreach ($row in (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'narration.json') -Raw -Encoding UTF8 | ConvertFrom-Json)) {
    $voice.SetOutputToWaveFile((Join-Path $folder ($row[0] + '.wav')))
    $voice.Speak($row[2])
    $voice.SetOutputToNull()
  }
} finally { $voice.Dispose() }
