@echo off
rem Setter opp nattlig backup av Heidis budsjett (kl. 03:00, og ved oppstart hvis maskinen var av).
set DIR=%~dp0
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"' + '%DIR%heidis-budsjett-backup.ps1' + '\"');" ^
  "$t = New-ScheduledTaskTrigger -Daily -At 03:00;" ^
  "$s = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries;" ^
  "Register-ScheduledTask -TaskName 'Heidis budsjett backup' -Action $a -Trigger $t -Settings $s -Force | Out-Null"
powershell -NoProfile -ExecutionPolicy Bypass -File "%DIR%heidis-budsjett-backup.ps1"
echo.
echo Ferdig. Se mappen "Heidis budsjett backup" paa skrivebordet.
pause
