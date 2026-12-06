#!/bin/bash
# OpenEdit FX — instalador para macOS (duplo clique; na 1a vez: botão direito > Abrir)
# Gratuito e de código aberto. Não pede serial, cadastro nem internet.

HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$HERE/OpenEditFX"
EXT="$HOME/Library/Application Support/Adobe/CEP/extensions"
DEST="$EXT/OpenEditFX"

clear
echo ""
echo "  =============================================================="
echo "               OpenEdit FX  —  Instalador para macOS"
echo "     Plugin gratuito e de código aberto para Adobe Premiere Pro"
echo "  =============================================================="
echo ""

fim() { echo ""; read -n 1 -s -r -p "  Pressione qualquer tecla para fechar..."; echo ""; exit "${1:-0}"; }

if [ ! -f "$SRC/CSXS/manifest.xml" ]; then
  echo "  [ERRO] Não encontrei a pasta \"OpenEditFX\" ao lado deste arquivo."
  echo "         Descompacte o ZIP inteiro antes de rodar o instalador."
  fim 1
fi

# 1. Premiere fechado
while pgrep -f "Adobe Premiere Pro.app" >/dev/null 2>&1; do
  echo "  [ATENÇÃO] O Premiere Pro está aberto. Salve o projeto e feche o Premiere."
  read -n 1 -s -r -p "            Depois de fechar, aperte qualquer tecla..."; echo ""
done
echo "  [1/4] Premiere Pro fechado ............................ OK"

# 2. versões antigas
rm -rf "$EXT/FrameEditor" 2>/dev/null
for OLD in "$EXT/FXMasterPremiere" "/Library/Application Support/Adobe/CEP/extensions/FXMasterPremiere"; do
  if [ -d "$OLD" ]; then
    echo ""
    echo "  Encontrei o \"FX Master Premiere\" (versão antiga, paga) em:"
    echo "    $OLD"
    read -r -p "  Remover para não aparecer duas vezes no menu? (s/n) " R
    if [[ "$R" =~ ^[sSyY] ]]; then
      rm -rf "$OLD" 2>/dev/null || sudo rm -rf "$OLD"
      [ -d "$OLD" ] && echo "  Não consegui apagar. Apague a pasta acima manualmente." || echo "  Versão antiga removida."
    fi
    echo ""
  fi
done
echo "  [2/4] Versões antigas verificadas ..................... OK"

# 3. cópia
echo "  [3/4] Copiando arquivos (pode levar alguns minutos por causa dos packs)..."
mkdir -p "$DEST"
if ! rsync -a --exclude tests --exclude tools --exclude dist --exclude .git --exclude .debug --exclude .DS_Store "$SRC/" "$DEST/"; then
  echo "  [ERRO] Falha ao copiar. Verifique o espaço em disco e tente de novo."
  fim 1
fi
xattr -dr com.apple.quarantine "$DEST" 2>/dev/null || true
echo "        Cópia concluída ..................................... OK"

# 4. libera extensões não assinadas
for v in 9 10 11 12 13 14 15; do defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1; done
echo "  [4/4] Premiere configurado para carregar o plugin ..... OK"

echo ""
echo "  =============================================================="
echo "    PRONTO!"
echo ""
echo "    1. Abra o Premiere Pro"
echo "    2. Menu  Janela > Extensões > OpenEdit FX"
echo "       (em versões novas: Janela > Extensões (legado))"
echo ""
echo "    Para os Presets/Motion Presets: na primeira vez, permita o"
echo "    Premiere em Ajustes do Sistema > Privacidade e Segurança >"
echo "    Acessibilidade."
echo ""
echo "    Não apareceu? Veja \"COMO INSTALAR.html\" > Problemas comuns."
echo "  =============================================================="
fim 0
