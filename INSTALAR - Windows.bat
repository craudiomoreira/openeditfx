@echo off
setlocal EnableExtensions EnableDelayedExpansion
title OpenEdit FX - Instalador / Installer
color 0E
cls
echo.
echo  ==============================================================
echo                 OpenEdit FX  -  Instalador para Windows
echo     Plugin gratuito e de codigo aberto para Adobe Premiere Pro
echo  ==============================================================
echo.
echo   Nao precisa de serial, cadastro nem internet.
echo   No serial, no account, no internet needed.
echo.

set "SRC=%~dp0OpenEditFX"
set "DEST=%APPDATA%\Adobe\CEP\extensions\OpenEditFX"

if not exist "%SRC%\CSXS\manifest.xml" (
  echo  [ERRO] Nao encontrei a pasta "OpenEditFX" ao lado deste arquivo.
  echo         Descompacte o ZIP inteiro antes de rodar o instalador
  echo         ^(nao rode de dentro do ZIP^).
  echo.
  pause
  exit /b 1
)

rem ---------- 1. Premiere precisa estar fechado ----------
:checkPremiere
tasklist /FI "IMAGENAME eq Adobe Premiere Pro.exe" 2>nul | find /I "Adobe Premiere Pro.exe" >nul
if not errorlevel 1 (
  echo  [ATENCAO] O Premiere Pro esta aberto. Salve seu projeto e feche o Premiere.
  echo      Premiere Pro is open. Save your project and close it.
  echo.
  echo      Depois de fechar, aperte qualquer tecla para continuar...
  pause >nul
  goto checkPremiere
)
echo  [1/3] Premiere Pro fechado ............................ OK

rem ---------- 2. copia ----------
echo  [2/3] Copiando arquivos...
echo        Destino: %DEST%
if not exist "%DEST%" mkdir "%DEST%"
robocopy "%SRC%" "%DEST%" /E /NFL /NDL /NJH /NJS /NP /R:1 /W:1 /XD "%SRC%\tests" "%SRC%\tools" "%SRC%\dist" ".git" /XF ".debug" >nul
if %errorlevel% GEQ 8 (
  echo.
  echo  [ERRO] Falha ao copiar os arquivos. Verifique o espaco em disco e tente de novo.
  pause
  exit /b 1
)
echo        Copia concluida ..................................... OK

rem ---------- 3. libera extensoes nao assinadas ----------
for %%V in (9 10 11 12 13 14 15) do reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
echo  [3/3] Premiere configurado para carregar o plugin ..... OK

echo.
echo  ==============================================================
echo    PRONTO  /  DONE
echo.
echo    1. Abra o Premiere Pro
echo    2. Menu  Janela ^> Extensoes ^> OpenEdit FX
echo       ^(Window ^> Extensions ^> OpenEdit FX^)
echo       Em versoes novas o menu se chama "Extensoes (legado)".
echo.
echo    Nao apareceu? Veja "COMO INSTALAR.html" ^> Problemas comuns.
echo  ==============================================================
echo.
pause
endlocal
