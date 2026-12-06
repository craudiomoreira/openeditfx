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
echo  [1/4] Premiere Pro fechado ............................ OK

rem ---------- 2. versoes antigas ----------
if exist "%APPDATA%\Adobe\CEP\extensions\FrameEditor" rmdir /S /Q "%APPDATA%\Adobe\CEP\extensions\FrameEditor" >nul 2>&1
set "OLD="
if exist "%APPDATA%\Adobe\CEP\extensions\FXMasterPremiere" set "OLD=%APPDATA%\Adobe\CEP\extensions\FXMasterPremiere"
if exist "%ProgramFiles(x86)%\Common Files\Adobe\CEP\extensions\FXMasterPremiere" set "OLD=%ProgramFiles(x86)%\Common Files\Adobe\CEP\extensions\FXMasterPremiere"
if defined OLD (
  echo.
  echo  Encontrei o "FX Master Premiere" ^(versao antiga, paga^) em:
  echo    !OLD!
  choice /C SN /M "  Remover a versao antiga para nao aparecer duas vezes no menu? (S=Sim, N=Nao)"
  if not errorlevel 2 (
    rmdir /S /Q "!OLD!" >nul 2>&1
    if exist "!OLD!" (
      echo  [ATENCAO] Nao consegui apagar ^(precisa de administrador^). Apague a pasta acima manualmente.
    ) else (
      echo      Versao antiga removida.
    )
  )
  echo.
)
echo  [2/4] Versoes antigas verificadas ..................... OK

rem ---------- 3. copia ----------
echo  [3/4] Copiando arquivos ^(pode levar alguns minutos por causa dos packs^)...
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

rem ---------- 4. libera extensoes nao assinadas ----------
for %%V in (9 10 11 12 13 14 15) do reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
echo  [4/4] Premiere configurado para carregar o plugin ..... OK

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
