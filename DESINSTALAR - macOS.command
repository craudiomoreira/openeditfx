#!/bin/bash
echo ""
echo "  OpenEdit FX — Desinstalador"
echo ""
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/OpenEditFX"
if [ -d "$DEST" ]; then rm -rf "$DEST" && echo "  OpenEdit FX removido."; else echo "  OpenEdit FX não está instalado."; fi
read -r -p "  Apagar também suas configurações e o índice da biblioteca? (s/n) " R
if [[ "$R" =~ ^[sSyY] ]]; then rm -rf "$HOME/Library/Application Support/OpenEditFX" && echo "  Configurações apagadas."; fi
echo ""
read -n 1 -s -r -p "  Pressione qualquer tecla para fechar..."
echo ""
