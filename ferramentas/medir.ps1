# Mede quanto o app gasta parado: processador, placa de vídeo e memória (o app + os processos do WebView2 dele).
# Uso: powershell -File ferramentas\medir.ps1 -Perfil a -Segundos 30
param([string]$Perfil = 'a', [int]$Segundos = 30)

function Processos {
  Get-CimInstance Win32_Process | Where-Object {
    (($_.Name -eq 'sala.exe' -or $_.Name -eq 'RVC.exe') -and $_.CommandLine -match "--perfil $Perfil(\s|$)") -or
    ($_.Name -eq 'msedgewebview2.exe' -and $_.CommandLine -match "perfis\\$Perfil\\webview")
  }
}
$antes = @{}
foreach ($p in Processos) { $antes[$p.ProcessId] = $p.KernelModeTime + $p.UserModeTime }
if (-not $antes.Count) { "nenhum processo do perfil $Perfil"; exit 1 }
$pids = @($antes.Keys | ForEach-Object { [int]$_ })
# uso da placa de vídeo por processo (soma dos motores 3D e de cópia)
$amostrasGpu = @()
$fim = (Get-Date).AddSeconds($Segundos)
while ((Get-Date) -lt $fim) {
  $c = (Get-Counter '\GPU Engine(*)\Utilization Percentage' -ErrorAction SilentlyContinue).CounterSamples |
    Where-Object { $n = $_.InstanceName; $pids | Where-Object { $n -like "pid_$($_)_*" } }
  $amostrasGpu += ($c | Measure-Object CookedValue -Sum).Sum
  Start-Sleep -Milliseconds 900
}
$cpu = 0
foreach ($p in Processos) { if ($antes.ContainsKey($p.ProcessId)) { $cpu += ($p.KernelModeTime + $p.UserModeTime) - $antes[$p.ProcessId] } }
$nucleos = [Environment]::ProcessorCount
$pctCpu = $cpu / 1e7 / $Segundos * 100 / $nucleos
$mem = (Get-Process -Id $pids -ErrorAction SilentlyContinue | Measure-Object PrivateMemorySize64 -Sum).Sum / 1MB
'processos: {0}' -f $pids.Count
'processador: {0:N2}% do PC ({1:N1}% de um núcleo)' -f $pctCpu, ($pctCpu * $nucleos)
'placa de vídeo: {0:N1}% (média)' -f (($amostrasGpu | Measure-Object -Average).Average)
'memória: {0:N0} MB' -f $mem
