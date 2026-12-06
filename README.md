# OpenEdit FX

**Plugin gratuito e de código aberto para Adobe Premiere Pro** — Auto Edit, remoção de silêncios, cortes, sincronização multicâmera, legendas animadas com MOGRT, títulos, efeitos sonoros automáticos, presets, Motion Presets, animação de texto, ducking e normalização.

*Free & open-source panel for Adobe Premiere Pro · Panel gratuito y de código abierto para Adobe Premiere Pro.*

- ✅ **Sem serial, sem teste de 15 dias, sem cadastro, sem internet**
- ✅ Windows 10/11 e macOS 11+ (Intel e Apple Silicon)
- ✅ Premiere Pro 2022 (22.0) ou mais novo
- ✅ Interface em Português, English e Español
- ✅ Licença [MIT](LICENSE)

> O OpenEdit FX é a versão open source do antigo *FX Master Premiere* (1.6.8). Todas as funções foram mantidas; o sistema de licença foi removido.

---

## Instalar (usuário final)

1. **Feche o Premiere Pro.**
2. Dê **duplo clique** no instalador:
   - **Windows:** `INSTALAR - Windows.bat`
   - **macOS:** `INSTALAR - macOS.command` *(na primeira vez: botão direito › Abrir › Abrir)*
3. Abra o Premiere: **Janela › Extensões › OpenEdit FX**.

Só isso. O instalador fecha a porta para os erros mais comuns: confere se o Premiere está fechado, oferece remover a versão antiga paga, copia o plugin para a pasta certa **do seu usuário** (não precisa de administrador) e já libera extensões não assinadas (`PlayerDebugMode`) para todas as versões do Premiere. Não existe mais arquivo de registro (`Keys.reg`) para baixar, nem pasta para encontrar à mão.

👉 Guia passo a passo com solução de problemas: **[COMO INSTALAR.html](COMO%20INSTALAR.html)**
👉 Manual de uso: **[Docs/](Docs/)** (PT · EN · ES)

Para remover: `DESINSTALAR - Windows.bat` ou `DESINSTALAR - macOS.command`.

---

## Estrutura do pacote

```
OpenEditFX/                         ← esta pasta (o que vai no ZIP / no repositório)
├─ INSTALAR - Windows.bat           instalador em 1 clique
├─ INSTALAR - macOS.command
├─ DESINSTALAR - Windows.bat
├─ DESINSTALAR - macOS.command
├─ COMO INSTALAR.html               guia ilustrado PT/EN/ES + problemas comuns
├─ LEIA-ME.txt                      resumo rápido PT/EN/ES
├─ LICENSE                          MIT
├─ CONTRIBUTING.md                  como contribuir
├─ CHANGELOG.md
├─ Docs/                            manuais de uso (Markdown + PDF) e vídeos
└─ OpenEditFX/                      a extensão CEP propriamente dita
   ├─ CSXS/manifest.xml             ID org.openeditfx.premiere
   ├─ client/                       painel (HTML/CSS/JS)
   ├─ host/                         ExtendScript (timeline)
   ├─ node/                         motor Node (áudio, biblioteca, SRT, sync…)
   ├─ locales/                      pt-BR, en-US, es-ES
   ├─ data/                         configurações padrão e links (config.json)
   ├─ packs/                        conteúdo: MOGRT, SFX, Presets, Text Animation, Motion Presets
   └─ README.md                     documentação técnica completa (desenvolvedores)
```

## Desenvolvimento

A documentação técnica (arquitetura, debug na porta 8098, como cada ferramenta funciona, empacotamento ZXP) está em **[OpenEditFX/README.md](OpenEditFX/README.md)**.

Atalho para desenvolver com recarga imediata:

```bat
:: Windows (Prompt como administrador)
mklink /D "%APPDATA%\Adobe\CEP\extensions\OpenEditFX" "C:\caminho\do\repo\OpenEditFX"
reg add HKCU\Software\Adobe\CSXS.12 /v PlayerDebugMode /t REG_SZ /d 1 /f
```

```bash
# macOS
ln -s "/caminho/do/repo/OpenEditFX" ~/Library/Application\ Support/Adobe/CEP/extensions/OpenEditFX
defaults write com.adobe.CSXS.12 PlayerDebugMode 1
```

Contribuições são bem-vindas — veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Sobre o conteúdo dos packs

O código está sob MIT. Os arquivos de mídia em `OpenEditFX/packs/` (templates MOGRT, efeitos sonoros, presets e prévias) podem ter licença própria dos autores originais. Antes de publicar o repositório, confirme que você tem direito de redistribuir cada pack — ou publique o código sem os packs e distribua o conteúdo à parte. O plugin funciona com a pasta `packs/` vazia: o usuário adiciona as próprias pastas em cada aba.

## Licença

[MIT](LICENSE) © 2026 openeditfx
