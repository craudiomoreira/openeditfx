/*
 * keys.js — manda Ctrl/Cmd+C e Ctrl/Cmd+V para a janela do Premiere.
 * O Premiere não expõe copiar/colar de clipes por script; é o único caminho que
 * traz o clipe inteiro (efeitos, keyframes, camadas de ajuste) de uma vez.
 *   Windows: PowerShell + WScript.Shell (AppActivate + SendKeys)
 *   macOS:   osascript / System Events (exige permissão de Acessibilidade)
 * Antes da tecla vai Shift+3 (atalho padrão do Premiere que foca a Timeline).
 */
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const psQuote = v => "'" + String(v).replace(/'/g, "''") + "'";
const readTxt = f => { try { return fs.readFileSync(f, 'utf8').replace(/^﻿/, '').trim(); } catch (e) { return ''; } };

function runPowerShell(dir, lines, name, sta) {
  return new Promise(resolve => {
    const file = path.join(dir, name);
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, lines.join('\r\n'), 'utf8'); }
    catch (e) { return resolve({ ok: false, why: 'script: ' + e }); }
    let args = ['-NoProfile'];
    if (sta) args.push('-STA');
    args = args.concat(['-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', file]);
    cp.execFile('powershell', args, { timeout: 9000, windowsHide: true }, err => resolve({ ok: !err, why: err ? String(err.message || err) : '' }));
  });
}

/**
 * tecla: '^c' | '^v'
 * -> { ok, why, info, activated }  activated=false: nenhuma tecla saiu (pode repetir sem risco)
 */
function sendToPremiere(dataDir, tecla) {
  const infoFile = path.join(dataDir, 'sendkey-last.txt');
  const pidFile = path.join(dataDir, 'premiere-pid.txt');
  const second = tecla !== '^c';

  if (process.platform === 'darwin') {
    const k = tecla === '^c' ? 'c' : 'v';
    const script = 'tell application "System Events"\n  keystroke "3" using {shift down}\n  delay 0.12\n  keystroke "' + k + '" using {command down}\n  delay 0.35\nend tell';
    return new Promise(resolve => {
      cp.execFile('osascript', ['-e', script], { timeout: 9000 }, err => {
        let why = err ? String(err.message || err) : '';
        if (err && /not allowed|assistive|1743/i.test(why)) why = 'MAC_ACCESSIBILITY';
        resolve({ ok: !err, why, info: '', activated: !err });
      });
    });
  }
  if (process.platform !== 'win32') return Promise.resolve({ ok: false, why: 'UNSUPPORTED_OS', info: '', activated: false });

  const lines = [
    '$ErrorActionPreference = "SilentlyContinue"',
    '$w = New-Object -ComObject WScript.Shell',
    '$pid2 = $null',
    'if (Test-Path ' + psQuote(pidFile) + ') { $pid2 = (Get-Content ' + psQuote(pidFile) + ' | Select-Object -First 1).Trim() }',
    '$p = $null',
    'if ($pid2) { $p = Get-Process -Id $pid2 -ErrorAction SilentlyContinue }',
    'if (-not $p) { $p = Get-Process -Name "Adobe Premiere Pro*" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1 }',
    'if (-not $p) { $p = Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and ($_.ProcessName -like "*Premiere*" -or $_.MainWindowTitle -like "*Premiere*") } | Select-Object -First 1 }',
    // logo depois de trocar de sequência a janela principal fica alguns décimos sem handle
    '$tent = 0',
    'while ($p -and $p.MainWindowHandle -eq 0 -and $tent -lt 10) {',
    '  Start-Sleep -Milliseconds 100',
    '  $tent = $tent + 1',
    '  $p.Refresh()',
    '  if ($p.MainWindowHandle -eq 0) { $q = Get-Process -Name "Adobe Premiere Pro*" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1; if ($q) { $p = $q } }',
    '}',
    '$info = "sem processo Premiere"',
    '$ativo = $false',
    'if ($p -and $p.MainWindowHandle -ne 0) {',
    '  $a = 0',
    '  while (-not $ativo -and $a -lt 4) {',
    '    $ativo = $w.AppActivate($p.Id)',
    '    if (-not $ativo) { Start-Sleep -Milliseconds 130 }',
    '    $a = $a + 1',
    '  }',
    '  Start-Sleep -Milliseconds ' + (second ? '140' : '300'),
    '  $p.Id | Out-File -Encoding ascii ' + psQuote(pidFile),
    '  $p.Refresh()',
    '  $info = "processo: " + $p.ProcessName + " | ativado: " + $ativo + " | " + $p.MainWindowTitle',
    '}',
    'if ($p -and $p.MainWindowHandle -ne 0) {',
    '  $w.SendKeys("+3")',
    '  Start-Sleep -Milliseconds 200',
    '  $w.SendKeys(' + psQuote(tecla) + ')',
    '  Start-Sleep -Milliseconds 350',
    '} else {',
    '  $info = "ATIVACAO FALHOU || " + $info',
    '}'
  ];
  if (tecla === '^c') {
    // confere o que foi para a área de transferência (formato de clipe do Premiere)
    lines.push('Add-Type -AssemblyName System.Windows.Forms');
    lines.push('$fmts = "(clipboard ilegivel)"');
    lines.push('try { $d = [System.Windows.Forms.Clipboard]::GetDataObject(); if ($d) { $fmts = ($d.GetFormats() -join ", ") } else { $fmts = "vazia" } } catch { }');
    lines.push('$info + " || formatos: " + $fmts | Out-File -Encoding utf8 ' + psQuote(infoFile));
  } else {
    lines.push('$info | Out-File -Encoding utf8 ' + psQuote(infoFile));
  }
  lines.push('exit 0');

  return runPowerShell(dataDir, lines, 'sendkey.ps1', tecla === '^c').then(r => {
    const info = readTxt(infoFile);
    return { ok: r.ok, why: r.why, info, activated: !/ATIVACAO FALHOU/.test(info || '') };
  });
}

function reveal(p) {
  if (!p) return;
  try {
    if (process.platform === 'win32') cp.exec('explorer /select,"' + p + '"');
    else cp.exec('open -R "' + p + '"');
  } catch (e) {}
}

module.exports = { sendToPremiere, reveal };
