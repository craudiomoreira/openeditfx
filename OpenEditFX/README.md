# OpenEdit FX v2.0 — extensão CEP para Adobe Premiere Pro

Painel para Premiere Pro (Windows e macOS) que faz **Auto Edit**: remove silêncios, corta nas pausas, transcreve, cria legendas e títulos animados, coloca efeitos sonoros sincronizados, adiciona transições e faz ducking da música. Cada ferramenta também funciona sozinha.

- Interface em **Português, English e Español** (botão PT/EN/ES no topo)
- HTML + CSS + JavaScript no painel, **ExtendScript** para a timeline e **Node.js** para análise de áudio, biblioteca e transcrição
- Sem dependências externas obrigatórias (nada de `npm install` para rodar)

---

## Sumário

1. [Instalação](#1-instalação)
2. [Desenvolvimento](#2-desenvolvimento)
3. [Debug](#3-debug)
4. [Como a extensão CEP é carregada](#4-como-a-extensão-cep-é-carregada)
5. [Configuração no Windows](#5-configuração-no-windows)
6. [Configuração no macOS](#6-configuração-no-macos)
7. [Pasta de SFX](#7-pasta-de-sfx)
8. [Pasta de MOGRT](#8-pasta-de-mogrt) · [Pasta de Presets](#8b-pasta-de-presets) · [Animação de texto](#8c-animação-de-texto) · [Motion Presets](#8d-motion-presets)
9. [Build e testes](#9-build-e-testes)
10. [Empacotamento final (ZXP assinado)](#10-empacotamento-final-zxp-assinado)
11. [Transcrição (nativa do Premiere + SRT)](#11-transcrição)
12. [Como cada ferramenta funciona](#12-como-cada-ferramenta-funciona)
13. [Limitações conhecidas](#13-limitações-conhecidas)
14. [Estrutura de arquivos](#14-estrutura-de-arquivos)

---

## Requisitos

| | Mínimo |
|---|---|
| Premiere Pro | 2022 (22.0) ou mais novo — CEP 11 |
| Windows | 10 / 11 (64-bit) |
| macOS | 11 Big Sur ou mais novo (Intel e Apple Silicon) |
| Transcrição | a do próprio Premiere (23 ou mais novo), exportada em SRT |
| Opcional | ffmpeg (só para detecção de mudança de cena) |

---

## 1. Instalação

### Usuário final — instalador em 1 clique (recomendado)

Na raiz do pacote (uma pasta acima desta):

1. Feche o Premiere Pro.
2. Duplo clique em `INSTALAR - Windows.bat` ou `INSTALAR - macOS.command` (macOS, 1ª vez: botão direito › Abrir).
3. Premiere › **Janela › Extensões › OpenEdit FX**.

O instalador espera o Premiere fechar, oferece remover o FX Master Premiere antigo, copia esta pasta para o diretório de extensões **do usuário** (sem administrador) e liga o `PlayerDebugMode` para CSXS 9–15. Não há serial nem ativação. Guia completo: `COMO INSTALAR.html` na raiz.

### ZXP assinado

Se você gerar um `.zxp` assinado (seção 10), ele pode ser instalado com o [ZXP Installer (aescripts)](https://aescripts.com/learn/zxp-installer/) sem precisar de `PlayerDebugMode`.

### Manual

Copie esta pasta (sem `tests`, `tools`) para:

| Sistema | Pasta |
|---|---|
| Windows | `%APPDATA%AdobeCEPextensionsOpenEditFX` |
| macOS | `~/Library/Application Support/Adobe/CEP/extensions/OpenEditFX` |

e ligue o PlayerDebugMode (seções 5 e 6).

### Desinstalar
`DESINSTALAR - Windows.bat` ou `DESINSTALAR - macOS.command` na raiz. As configurações e o índice da biblioteca ficam em `%APPDATA%OpenEditFX` (Windows) ou `~/Library/Application Support/OpenEditFX` (macOS).

---

## 2. Desenvolvimento

1. Crie um link simbólico da pasta do projeto para a pasta de extensões, assim cada alteração vale na hora:
   - **Windows** (Prompt como administrador):
     `mklink /D "%APPDATA%\Adobe\CEP\extensions\OpenEditFX" "C:\caminho\do\OpenEditFX"`
   - **macOS**:
     `ln -s "/caminho/do/OpenEditFX" ~/Library/Application\ Support/Adobe/CEP/extensions/OpenEditFX`
2. Ligue o PlayerDebugMode (seções 5/6).
3. Abra o painel no Premiere.
4. Depois de editar:
   - **client/** (HTML/CSS/JS): clique com o botão direito no painel › *Recarregar*, ou feche e abra o painel.
   - **host/** (ExtendScript): feche e abra o painel (o `main.jsx` é recarregado com ele).
   - **node/**: feche e abra o painel (o Node é reiniciado).
   - **locales/**: troque o idioma no botão PT/EN/ES.

Para ver a interface fora do Premiere, abra `client/index.html` num navegador: entra o **modo demonstração** (sem timeline).

---

## 3. Debug

O arquivo `.debug` na raiz abre a porta **8098** para o DevTools do Chrome:

1. Com o painel aberto no Premiere, acesse `http://localhost:8098` no Chrome.
2. Clique em **OpenEdit FX**: você tem Console, Network, Sources etc.
3. Se os scripts do Premiere não carregarem, o console mostra `[OpenEditFX] host load` com o arquivo e a linha do erro.
4. Erros do ExtendScript chegam ao painel como códigos (`NO_SEQUENCE`, `HOST_ERROR`…) e aparecem no console com o detalhe técnico. O usuário só vê mensagens amigáveis.

Para depurar o ExtendScript direto, use o **ExtendScript Debugger** do VS Code apontando para o Premiere e rode `FE.call("seqInfo","{}")`.

O `.debug` **não** vai para o pacote final (o `tools/build.js` remove).

---

## 4. Como a extensão CEP é carregada

- `CSXS/manifest.xml` — ID `org.openeditfx.premiere`, Premiere `[22.0, 99.9]`, CSXS 11, painel redimensionável (mín. 320×420).
- Parâmetros do CEF: `--enable-nodejs` e `--mixed-context` (o painel usa `require()` do Node), `--allow-file-access` (preview de áudio/miniaturas locais).
- Ao abrir, o painel chama `FE.load("<extensão>/host")`, que carrega todos os `.jsx` pelo caminho real da extensão (o `$.fileName` do script do manifesto não é confiável no CEP). Os `.jsx` são ASCII puro (acentos em `\uXXXX`) para não depender da codificação do sistema.
- O painel conversa com o ExtendScript por `FE.call("funcao", "<json>")`, sempre recebendo `{"ok":true,"data":…}` ou `{"ok":false,"error":"CODIGO"}`. As chamadas entram numa fila (o ExtendScript é single-thread).

---

## 5. Configuração no Windows

Extensões não assinadas precisam do PlayerDebugMode. O instalador já faz isso; manualmente:

```bat
reg add HKCU\Software\Adobe\CSXS.11 /v PlayerDebugMode /t REG_SZ /d 1 /f
reg add HKCU\Software\Adobe\CSXS.12 /v PlayerDebugMode /t REG_SZ /d 1 /f
```

(CSXS.11 = Premiere 2022–2024; CSXS.12 = Premiere 2025 em diante.)

Pasta de dados do plugin: `%APPDATA%\OpenEditFX` (configurações, índice da biblioteca, cache de miniaturas, arquivos temporários de áudio — limpos automaticamente após 6 h).

---

## 6. Configuração no macOS

```bash
defaults write com.adobe.CSXS.11 PlayerDebugMode 1
defaults write com.adobe.CSXS.12 PlayerDebugMode 1
```

Se o painel não aparecer depois de copiar manualmente, remova a quarentena:

```bash
xattr -dr com.apple.quarantine ~/Library/Application\ Support/Adobe/CEP/extensions/OpenEditFX
```

Pasta de dados: `~/Library/Application Support/OpenEditFX`.

---

## 7. Pasta de SFX

O plugin **não inventa sons**: ele usa arquivos reais.

**Sons que acompanham o plugin** → coloque em `packs/Sound Effects/` antes de distribuir. Formatos: `.wav .mp3 .aif .aiff .m4a`.

```
packs/Sound Effects/
  Whooshes/Whoosh_01.wav
  Hits/Hit_Punch_03.wav
  Glitches/Glitch_07.wav
  Uppers to Downers/Up_to_Down-Transition_4.wav
```

**Sons do usuário** → aba **Sound FX › Biblioteca › Adicionar pasta** (ou Configurações › Bibliotecas). Pode adicionar quantas pastas quiser, em qualquer disco.

Como funciona:
- **Primeira vez**: varredura completa em segundo plano (não trava o Premiere), lendo nome, duração e formato pelo cabeçalho do arquivo.
- **Depois**: só arquivos novos ou alterados são lidos (compara tamanho + data). Dezenas de milhares de arquivos funcionam — a lista é virtual.
- **Categorias automáticas** pelo nome do arquivo e das pastas: Whoosh, Hit, Impact, Rise, Transition, Bass drop, Click, Glitch, Pop, Swoosh, UI, Cinematic. Exemplos: `Swish Hits` → Hit, `Swellers` → Rise, `TV Channel` → Glitch, `Film Gate` → Click, `FlyBy` → Whoosh.
- **Classificação manual**: troque a categoria no seletor de cada som; ela é mantida nas próximas varreduras.
- **Preview**: ▶ toca o som dentro do painel. ★ favorita. ＋ coloca no playhead. Selecione vários e use **Adicionar selecionados** (entram em sequência, um após o outro).

Os SFX vão para uma trilha chamada **SFX** (nome configurável). Se não existir, o plugin cria uma no fim. **Limpar SFX** remove só os sons que o plugin colocou (os que estão na bin “OpenEdit FX SFX”).

---

## 8. Pasta de MOGRT

A biblioteca de MOGRT (aba Legendas) lê a pasta `packs/Moght` do plugin e as pastas que você escolher no botão **+** (cada uma vira um filtro com o nome da pasta; o **×** no filtro tira a pasta da lista sem apagar nada). Os templates nativos do Premiere não entram, para a lista ficar limpa. Os filtros são as pastas de dentro de `Moght` (Titles, Landscape, Portrait, Square, Modern…); se uma pasta tiver subpastas, elas aparecem numa segunda linha. Se houver um vídeo com o mesmo nome do template ao lado dele (ex.: `Aurora 01 [A].mogrt` + `Aurora 01 [A].mp4`, ou numa subpasta `Preview`), ele vira a prévia que toca ao passar o mouse. A grade mostra 60 templates por vez (botão “Mostrar mais”) e carrega as miniaturas conforme você rola.

**Templates que acompanham o plugin** → `packs/Moght/`. **Outras pastas do usuário** → Legendas › Biblioteca MOGRT › Adicionar pasta.

A leitura não carrega o arquivo inteiro: só o índice do ZIP, o `definition.json` e a miniatura — MOGRTs de centenas de MB não travam o painel.

```
packs/Moght/
  TikTok/Pop Words.mogrt
  YouTube/Lower Third Clean.mogrt
  Bold/Impact Title.mogrt
```

- O plugin abre o `.mogrt` (é um ZIP), extrai a **miniatura** (e o vídeo de preview, se houver) para o cache e lê o `definition.json` (nome e campos de texto).
- Categorias automáticas pelo nome: Minimal, TikTok, Reels, YouTube, Cinematic, Bold, Modern, Animated, Kinetic (dá para trocar manualmente).
- Clique num template para ver detalhes; **duplo clique** aplica no playhead.
- **Usar nas legendas** / **Usar nos títulos** define o template padrão de cada função.
- Ao aplicar, o plugin preenche o primeiro campo de texto e, se o template expuser campos de tamanho, cor ou posição, aplica também o estilo escolhido.

Dica para o SFX automático: templates com `glitch` no nome recebem som de glitch; `impact`, `bold`, `hit` recebem hit; `fast`, `quick`, `whip` recebem whoosh.

---

## 8b. Pasta de Presets

A aba **Presets** mostra os packs de efeitos (transições, shakes, glitches, looks, color grades, animações de texto, sound design, música). **Não precisa apontar pasta nenhuma**: cole o pack inteiro em `packs/Presets/` e ele aparece sozinho.

```
packs/Presets/
  01. MEU PACK/            ← pack
    01. CAMERA SHAKES/             ← categoria
      1._CAMERA SHAKE - Medium Intensity.prproj   efeito (sequência do Premiere)
      1._CAMERA SHAKE - Medium Intensity.jpg      miniatura
      1._CAMERA SHAKE - Medium Intensity.mp4      prévia (muda)
      CAMERA SHAKES - Heavy - Layer 01.wav         som do efeito
  14. MUSIC STUDIO/
    Film/Epic Trailer 01.wav       pack só de áudio: cada .wav é um item
```

- Arquivos com o mesmo nome formam um item. Variantes `NOME_1` herdam a miniatura/prévia do `NOME`.
- Os `.wav` que o `.prproj` usa são descobertos lendo o projeto (cache em `cache/preset-refs.json`): tocam junto com a prévia e entram na timeline com o efeito, mesmo que o pack tenha sido criado em outro computador.
- Pastas de pack coladas direto em `packs/` (fora de `sfx/` e `mogrt/`) também são reconhecidas. Pastas extras: Presets › Pastas de presets › Adicionar pasta.

**Aplicar** (duplo clique): o plugin importa o `.prproj`, abre a sequência do efeito, seleciona os clipes e manda **Ctrl+C** para o Premiere; volta para a sua sequência, reserva trilhas livres no playhead (trava as que têm material), manda **Ctrl+V**, confere se nada foi parar em cima do seu material (se foi, desfaz e tenta de novo), ajusta a escala para o tamanho da sequência (vertical, quadrado, 4K) e destrava tudo. Copiar/colar é o único caminho que traz camada de ajuste, efeitos e keyframes intactos.
Se a cópia não chegar à timeline, ele cai sozinho para o modo **camada de ajuste** (recria os efeitos numa Camada de ajuste do projeto — crie uma em Arquivo › Novo › Camada de ajuste). Botão direito: aplicar como camada de ajuste, só importar, favoritar, mostrar na pasta.

> **macOS:** o atalho é enviado pelo System Events. Na primeira vez, permita o Premiere em Ajustes do Sistema › Privacidade e Segurança › **Acessibilidade**.
> **Windows:** usa PowerShell (já vem no sistema). Se uma aplicação for interrompida no meio, use **Destravar trilhas**.

---

## 8c. Animação de texto

Aba **Animação de texto**: MOGRTs que animam o texto (Decode, Fade, Position, Scale, Skew, Tracking…). Lidos sozinhos de `packs/Text Animation/` ou de qualquer pasta em `packs/` com “Text Animation” no nome:

```
packs/Text Animation/
  mogrt/Decode 1.mogrt                 aplicado na timeline
  Preview/Decode/Decode 1.webm         só para ver (liga pelo nome; a pasta vira a categoria)
```

- Passe o mouse no card para ver a animação; clique para escolher.
- **Duplo clique** ou **Aplicar no texto selecionado**: cada texto selecionado na timeline (título/legenda MOGRT ou texto feito com a ferramenta Texto) é trocado pela animação, no mesmo lugar e com a mesma duração, levando o texto. Clipes de vídeo comuns na seleção são ignorados.
- **Manter estilo do texto**: leva fonte, tamanho (a escala da camada volta a 100% para o tamanho bater), cor e posição do Movimento.
- **Substituir o original** desligado: a animação vai para uma trilha nova acima e o original fica desativado.
- **No playhead**: insere a animação numa trilha nova, sem texto selecionado.

---

## 8d. Motion Presets

Aba **Motion Presets**: animações de entrada e saída aplicadas nos clipes selecionados (2D/3D Rotation, Blur, Flicker, Glitch, Position, Scale, Shake…). Lidos sozinhos de `packs/Motion Presets/` ou de qualquer pasta em `packs/` com “Motion Presets” no nome:

```
packs/Motion Presets/
  Blur/Blur 01/Blur 01_IN.prproj    entrada (camada de ajuste animada)
  Blur/Blur 01/Blur 01_IN.gif       preview
  Blur/Blur 01/Blur 01_OUT.prproj   saída
  Shake/Shake 01/Shake 01.prproj    sem sufixo = entrada
```

- Um card por preset com selos IN/OUT; passar o mouse no selo mostra o gif daquela variante.
- Modo **Entrada**, **Saída** ou **Entrada + Saída**. Duplo clique (ou o botão) aplica em **cada clipe selecionado**: a camada animada é colada acima do clipe — no início (Entrada) ou terminando no fim dele (Saída) — e aparada para não passar do fim do clipe.
- Usa o mesmo copiar/colar dos Presets: a camada de ajuste do preset entra acima do clipe (trilhas livres, travas, conferência, desfazer se cair no lugar errado, ajuste ao quadro) e anima tudo o que estiver abaixo dela no trecho.
- Pastas de trabalho do Premiere (`Adobe Premiere Pro Auto-Save`, `Motion Graphics Template Media`) e projetos soltos sem preview são ignorados.

---

## 9. Build e testes

Requer Node 18+ no computador de desenvolvimento (o Premiere usa o Node embutido dele; não precisa instalar nada para o usuário final).

```bash
npm test            # motor Node (áudio, biblioteca, MOGRT, SRT, plano de SFX) + ExtendScript num Premiere simulado
npm run test:ui     # interface completa num Chromium + Premiere simulado (precisa de playwright e ffmpeg)
npm run build       # gera dist/OpenEditFX-2.0.0.zip
```

O que os testes cobrem:
- **engine.test.js** — WAV 16/24/32-bit e float, AIFF, MP3 e M4A (duração), detecção de silêncio/pausas/voz, normalização, varredura incremental, classificação manual, favoritos, leitura de `.mogrt` com ZIP aninhado, transcrição a partir do SRT do Premiere, remapeamento da transcrição depois de cortar, blocos de legenda, títulos, SRT ida e volta, plano de SFX, mix por clipes e localização do preset WAV do Premiere.
- **host-mock.test.js** — `removeRanges` mantendo vídeo e voz sincronizados (nos dois comportamentos possíveis do `move()`), trilhas travadas, música protegida, razor, pontos de edição, trilha de SFX, keyframes de ducking, ganho, transições, erros amigáveis e caminhos com acento.
- **ui/harness.js** — abre o painel real, roda Silêncios, Cortes, Biblioteca, SFX automático, Transcrição, Legendas, Áudio, Presets, Animação de texto, Motion Presets, Favoritos, Busca, Auto Edit completo, os 3 idiomas, tema claro e painel estreito, falhando em qualquer erro de JavaScript.

---

## 10. Empacotamento final (ZXP assinado)

Para distribuir sem pedir PlayerDebugMode, assine o pacote (opcional — o instalador da raiz já resolve o PlayerDebugMode):

1. Baixe o **ZXPSignCmd** em [Adobe-CEP/CEP-Resources › ZXPSignCMD](https://github.com/Adobe-CEP/CEP-Resources/tree/master/ZXPSignCMD).
2. Crie um certificado (uma vez só):
   ```bash
   ZXPSignCmd -selfSignedCert BR SP "OpenEdit FX" "OpenEdit FX" SUA_SENHA cert.p12
   ```
3. Gere o ZXP:
   ```bash
   node tools/build.js --zxp /caminho/ZXPSignCmd --cert cert.p12 --pass SUA_SENHA
   ```
   Saída: `dist/OpenEditFX-2.0.0.zxp` (com carimbo de tempo).

Antes de empacotar:
- coloque os sons em `packs/Sound Effects` e os templates em `packs/Moght`;
- atualize a versão em `package.json`, `CSXS/manifest.xml` e no cabeçalho do painel (`client/index.html`).

---

## 11. Transcrição

O plugin **não** usa serviços externos nem chaves de API. A transcrição é a do próprio Premiere Pro (versão 23 ou mais nova), que roda no computador do usuário, sem custo:

1. No Premiere: **Janela › Texto**, aba **Transcrição** › **Transcrever sequência** (escolha idioma e trilha da voz).
2. **Criar legendas**. Na aba **Legendas**, menu **•••** › **Exportar para arquivo SRT**.
3. No OpenEdit FX: aba **Transcrição** (ou o botão **Importar SRT** do rodapé) › escolha o arquivo.

O plugin transforma o SRT em texto com o tempo de cada palavra (distribuído dentro de cada bloco) e usa isso para: legendas animadas com MOGRT, títulos animados, corte por fim de frase e SFX em palavras fortes. O idioma escolhido (PT/EN/ES) só define quais palavras contam como “fortes”.

Importe o SRT **da sequência original, antes de remover silêncios**: o Auto Edit desloca os tempos automaticamente depois dos cortes. Qualquer outro SRT (de outro programa) também funciona.

---

## 12. Como cada ferramenta funciona

**Análise de áudio.** O plugin renderiza o áudio da timeline com o preset WAV do próprio Premiere (`exportAsMediaDirect`, só a trilha escolhida — as outras ficam mudas durante o render e voltam ao estado anterior). Se o preset não for encontrado, monta o mix a partir dos arquivos de origem (WAV direto; outros formatos com ffmpeg). O envelope RMS é calculado em janelas de 10 ms, em blocos, sem travar o painel.

**Remover silêncios.** Limite automático entre o piso de ruído e o nível da fala (ou manual em dB), silêncio mínimo, margens antes/depois. A forma de onda mostra os trechos em vermelho e os ajustes recalculam na hora. Na remoção: corta (razor) nas bordas, apaga os pedaços dentro dos trechos e puxa cada clipe para a esquerda pela soma dos trechos anteriores — **todas as trilhas destravadas andam juntas**, então vídeo, voz, títulos e SFX continuam sincronizados. Trilhas travadas e (opcional) a música não são tocadas.

**Auto Cut.** Pausas na fala (meio da pausa, respeitando as margens e o clipe mínimo), fim de frase (transcrição) ou mudança de cena (ffmpeg). Lista com checkbox por corte antes de aplicar; nada é apagado, só dividido.

**SFX automático.** Gatilhos: troca de clipe → whoosh/swoosh (começa um pouco antes do corte), entrada de texto/MOGRT → click/pop (ou hit/glitch/whoosh conforme o nome do template), palavra forte na fala → hit/impact. Espaço mínimo entre sons, volume em dB, alternância de arquivos para não repetir e preferência pelos favoritos. **Preview** lista tempo → som, com ▶ para ouvir e ✕ para tirar antes de aplicar.

**Legendas.** Quatro passos na aba Legendas:
1. *Arquivo* — arraste ou escolha `.srt`, `.vtt` ou `.csv` (o SRT da transcrição do Premiere serve).
2. *Texto* — manter como está ou reorganizar: caracteres por legenda, 1 a 4 linhas, duração máxima, pausa para dividir, palavra por palavra, remover pontuação/quebras, MAIÚSCULAS. Dá para corrigir o texto na lista.
3. *Estilo* — **Biblioteca**: escolha o MOGRT (filtro 16:9 / 9:16 / 1:1) e o painel mostra os controles do próprio template (cores, tamanhos, caixas, alinhamento, fonte), lidos do `definition.json`; o plugin detecta os campos de texto do template (até 4) e liga cada linha da legenda a um campo; campos que sobrarem são apagados (opcional). **Da timeline**: estilize um MOGRT no painel Gráficos essenciais, selecione o clipe e clique em *Pegar estilo* — todas as legendas saem iguais (fonte, cores, tamanho, posição/escala). **Legenda nativa**: trilha de legendas do Premiere.
4. *Onde* — trilha nova ou existente (pergunta antes de sobrescrever) e encaixe no quadro (caber inteiro / preencher a largura / tamanho original).
Depois: *Atualizar estilo na trilha* reaplica o estilo atual em todas as legendas (mantendo o texto) e *Copiar/Colar estilo* passa o visual de um MOGRT para outros.

**Títulos animados.** Encontra as frases de maior peso (números, palavras de ênfase como “nunca”, “grátis”, “horas”, palavras longas) e cria títulos em MAIÚSCULAS com o MOGRT escolhido, respeitando a quantidade (Poucos ≈ 1 a cada 30 s, Médio 15 s, Muitos 8 s).

**Auto Ducking.** Detecta os trechos de voz (unindo pausas curtas para a música não “bombear”) e cria keyframes de volume na trilha de música: ataque, redução (-6 a -18 dB) e retorno. Nada é renderizado.

**Normalizar.** Mede o nível da fala (ignorando silêncios) e aplica ganho no efeito Volume dos clipes, com teto de pico em -1 dB.

**Sincronizar câmeras e áudio (multicâmera).** Coloque as câmeras e os áudios externos (gravador, lapela, celular) na timeline, em qualquer posição e em trilhas diferentes, e clique em *Analisar*. Cada arquivo vira uma "fonte" (o vídeo e o áudio ligados a ele andam juntos; câmera só com vídeo na timeline usa o áudio do próprio arquivo, com ffmpeg). O plugin ouve cada fonte e compara a forma de onda com a da referência:
- impressão dos ataques sonoros a cada 1 ms (energia com pré-ênfase, em log — não importa o volume nem o microfone), em duas faixas (agudos e faixa cheia);
- correlação cruzada por FFT, que acha o atraso em qualquer distância (segundos ou minutos);
- ajuste fino pela própria forma de onda em 8 trechos com mais som — precisão abaixo de 1 ms, mesmo com eco, ruído ou áudio de celular;
- confiança (alta/média/baixa) pelo quanto o pico se destaca. Fonte sem som em comum com a referência é alinhada **em cadeia**, por outra fonte já sincronizada.

A referência padrão é o áudio externo mais longo (ou a fonte mais longa); dá para trocar na lista. *Sincronizar* move os clipes (vídeo no quadro exato; áudio externo na amostra), sem mexer na referência — se alguma fonte fosse parar antes do zero, tudo anda junto para a direita. Opção de desativar o áudio das câmeras quando há áudio externo. Com ffmpeg, o áudio sai direto dos arquivos; sem ffmpeg, o Premiere renderiza cada trilha e o plugin lê o trecho de cada clipe. Tem Desfazer. Para editar em multicâmera depois: selecione os clipes sincronizados → Clipe › Aninhar → botão direito na sequência aninhada › Multicâmera › Ativar.

**Vícios de linguagem (Auto Edit).** A transcrição acha "ãh", "é…", "hum", "tipo", "né", expressões da lista (editável, por idioma) e palavras repetidas ("eu eu" — sai a primeira). Como o SRT só tem o tempo das frases, o tempo de cada palavra é estimado; por isso o corte é ajustado pelo áudio, de pausa a pausa em volta da palavra. Só sai o que tem pausa clara dos dois lados (palavra colada nas outras fica). "a", "e", "um" e "há" nunca contam como hesitação. O corte vai junto com o dos silêncios (mesma sincronia) e a transcrição é ajustada para as legendas.

**Corte multicâmera automático (Auto Edit).** Com as câmeras sincronizadas (uma por trilha de vídeo) e um microfone por pessoa (uma trilha de áudio cada), o plugin mede a cada 10 ms quem está falando — comparando cada microfone com a própria fala dele, então o vazamento de um microfone no outro não confunde. Regras de editor: plano mínimo (calmo 3 s / normal 2 s / rápido 1,2 s), falas curtas ("sim", "uhum") não trocam a câmera, o corte entra 0,2 s antes da pessoa falar, os dois falando → câmera geral (opcional), silêncio mantém o plano e, se quiser, falas longas ganham a geral no meio. As câmeras são cortadas nas trocas e os planos fora do ar ficam **desativados** (nada é apagado: reative um pedaço para trocar à mão). A configuração aparece no Auto Edit quando a etapa é ligada, já preenchida com as trilhas de câmera e de gravação da timeline.

**Tamanho das prévias.** Botões − / + ao lado da busca em Animação de texto, Motion Presets, biblioteca de MOGRT (Legendas › Títulos) e Presets; o tamanho fica salvo por área.

**Presets.** Biblioteca de packs de efeitos com prévia em vídeo + som, busca em todos os packs, favoritos, “tocar todos” e aplicação por copiar/colar (ver [Pasta de Presets](#8b-pasta-de-presets)).

**Movimentos rápidos** (aba Presets). Zoom suave, punch in/out, camera shake, pan, rotação, speed ramp, motion blur, escala, centralizar e reset, com intensidade de 1 a 10, nos clipes selecionados.

**Clonar estilo.** Copia Movimento, Opacidade, Lumetri, Transformar e demais efeitos (valores e keyframes) do clipe A e cola nos selecionados, escolhendo quais partes.

**Fonte do template.** Nos controles do template há um seletor com as fontes instaladas no computador (busca por família, estilos em botões, cada nome aparece na própria fonte). Troca só a fonte — cores, animação e o resto do design continuam iguais; o botão ao lado volta para a fonte original. Se o template usa uma fonte que não está instalada, aparece um aviso (e um ícone no card da biblioteca); se o autor travou a fonte no After Effects, o plugin avisa que ela não pode ser trocada. Legendas com até **6 linhas**, cada uma num campo de texto do template.

**Texto que não estoura a tela.** Nenhuma linha de legenda passa do limite de caracteres — inclusive no modo “original” (o SRT do Premiere vem com linhas longas). O limite também é calculado pelo template escolhido: largura da composição do .mogrt, tamanho da fonte (× escala da camada) e a largura real das letras medida com a fonte dele. Bloco que não cabe vira dois ou mais, divididos pelo tempo das palavras; e se uma linha ainda ficar larga (palavra muito longa), só aquele clipe é reduzido para caber.

**Auto Edit.** Ordem: sincronizar câmeras e áudio → análise → silêncios + vícios de linguagem (num corte só) → cortes → corte multicâmera → Auto Zoom → legendas → títulos → ducking → normalização. As legendas usam **só MOGRT**, com o template, o estilo, as linhas e a trilha escolhidos na aba **Legendas** (se não houver template escolhido, a etapa é pulada com aviso). Transições automáticas e SFX automático saíram do Auto Edit (o SFX automático continua na aba Sound FX). **Auto Zoom**: rápido (punch ~0,2 s), médio (rampa ~0,7 s) ou suave (empurra devagar o take inteiro), em poucos/médio/muitos takes — nunca em dois takes seguidos, com intervalo mínimo entre zooms, alternando aproximar e afastar; a escala é relativa à do clipe, então funciona igual em sequência horizontal, vertical, 1:1 e 4K, e clipe que já tem animação de escala não é tocado. A sincronização roda **antes de tudo, como uma fase separada**, exatamente como a aba Sincronizar (mesmo código e Desfazer próprio); só quando ela termina o Auto Edit começa — e a cópia de segurança dele já é da sequência sincronizada. Os arquivos sincronizados ficam guardados: a trilha deles nunca é tratada como música no corte de silêncios nem no ducking. O SRT importado e os trechos de voz se referem à timeline original e são **remapeados** depois dos cortes. Se uma etapa de acabamento falhar, ela fica vermelha na linha do tempo do progresso e o Auto Edit segue; o resumo lista os avisos.

**Desfazer (em cada área).** Toda ação que mexe na timeline (Silêncios, Cortes, Sound FX, Legendas, Áudio, Sincronizar, Presets, Motion Presets, Animação de texto, Auto Edit) mostra uma barra **Desfazer** no topo da área, com a última ação e a hora (guarda as 5 últimas por área). Antes da ação o plugin fotografa os clipes e copia a sequência:
- se a ação **só acrescentou** clipes (SFX, legendas, títulos, presets…), a cópia é descartada e o Desfazer remove **apenas** os clipes que ela colocou — o resto do que você fez depois continua;
- se ela **cortou, moveu, apagou** ou mudou propriedades (silêncios, cortes, Auto Edit, ducking, estilo de legenda, animação de texto substituindo o original), o Desfazer volta a sequência para a cópia feita antes; a versão com a ação fica guardada na bin “OpenEdit FX Backups”.

**Segurança.** Antes de qualquer alteração: confirmação (“Esta operação vai modificar sua timeline”) e cópia da sequência na bin “OpenEdit FX Backups”. Tudo também fica no histórico do Premiere (Ctrl+Z). Nenhuma mídia original é alterada.

---

## 13. Limitações conhecidas

São limites da API de scripting do Premiere, não do plugin:

- **Estilo da legenda nativa** (fonte, cor, posição) não é exposto ao script: ajuste no painel Propriedades / estilo de trilha. No modo MOGRT o estilo é aplicado quando o template expõe esses campos.
- **Transições, razor, motion blur e speed** usam a API interna “QE” do Premiere, presente em todas as versões atuais mas não documentada pela Adobe.
- **Speed ramp** aplica uma aceleração constante (1,5× a 2×). Rampas com curva de Time Remapping não são acessíveis por script.
- **Transcrição**: o Premiere não oferece a transcrição por script, por isso o fluxo é transcrever no painel Texto e importar o SRT.
- **Detecção de cena** precisa do ffmpeg instalado (ou o caminho em Configurações).
- **Sincronizar**: o script não cria a "Sequência de origem multicâmera" nem aninha clipes; o plugin alinha os clipes na timeline e você aninha/ativa o multicâmera com dois cliques. Câmera que está **só como vídeo** na timeline precisa do ffmpeg para ter o áudio lido. Para evitar choque entre clipes, deixe cada câmera na sua trilha.
- **Presets** dependem de mandar Ctrl/Cmd+C e Ctrl/Cmd+V para a janela do Premiere (não existe copiar/colar de clipes por script). Não mexa no teclado/mouse durante os ~2 s da aplicação. O atalho Shift+3 (focar Timeline) precisa estar no padrão.
- O nome das transições/efeitos depende do idioma do Premiere; o plugin tenta português, inglês, espanhol e francês e permite digitar o nome em Configurações.

---

## 14. Estrutura de arquivos

```
OpenEditFX/
├─ CSXS/manifest.xml          manifesto CEP
├─ .debug                     porta 8098 para DevTools (só desenvolvimento)
├─ client/                    painel
│  ├─ index.html
│  ├─ css/style.css
│  ├─ js/  bridge, ui, ops, app, i18n, icons, views/*
│  ├─ lib/CSInterface.js
│  └─ assets/
├─ host/                      ExtendScript (ES3)
│  ├─ main.jsx  sequence.jsx  timeline.jsx  audio.jsx  sfx.jsx  captions.jsx  mogrt.jsx  textanim.jsx  motion.jsx  presets.jsx
├─ node/                      motor Node (sem dependências)
│  ├─ index.js  wav.js  audio.js  scanner.js  classify.js  database.js
│  ├─ mogrt.js  srt.js  keywords.js  sfxplan.js  transcribe.js  tools.js
│  ├─ presets.js (packs de efeitos)  keys.js (Ctrl+C/V para o Premiere)  textanim.js (animações de texto)  motionpresets.js
├─ locales/  pt-BR.json  en-US.json  es-ES.json
├─ data/presets/defaults.json configurações padrão
├─ packs/Moght  packs/Sound Effects  packs/Presets  packs/Text Animation  packs/Motion Presets   conteúdo (nomes antigos sfx/mogrt/presets/textanim/motion também valem)
├─ tests/                     testes (não vão no pacote)
└─ tools/build.js             gera ZIP / ZXP
```

### Adicionar um idioma
Copie `locales/en-US.json`, traduza os valores e registre o código em `client/js/i18n.js` (`LANGS`).

---

## Licença

Código sob licença MIT (arquivo `LICENSE` na raiz do pacote). O conteúdo de `packs/` pode ter licença própria dos autores originais.
