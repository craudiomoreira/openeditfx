@echo off
title OpenEdit FX - Desinstalar
echo.
echo  OpenEdit FX - Desinstalador
echo.
set "DEST=%APPDATA%\Adobe\CEP\extensions\OpenEditFX"
if exist "%DEST%" (
  rmdir /S /Q "%DEST%"
  echo  OpenEdit FX removido.
) else (
  echo  OpenEdit FX nao esta instalado.
)
echo.
choice /C SN /M "  Apagar tambem suas configuracoes e o indice da biblioteca? (S=Sim, N=Nao)"
if not errorlevel 2 (
  if exist "%APPDATA%\OpenEditFX" rmdir /S /Q "%APPDATA%\OpenEditFX"
  echo  Configuracoes apagadas.
)
echo.
pause
