@echo off
rem Watchdog simple de L (Windows): si L se cae, lo levanta de nuevo.
rem Si Felipe lo apaga con !apagar (salida limpia), se queda apagado.
cd /d %~dp0
:loop
node src\index.js
if %ERRORLEVEL% EQU 0 (
  echo L se apago limpio ^(orden del dueno^). No lo revivo.
  goto fin
)
echo L se cayo. Lo levanto en 5 segundos...
timeout /t 5 >nul
goto loop
:fin
pause
