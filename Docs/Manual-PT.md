# OpenEdit FX — Manual de uso

**Versão 1.0 · gratuito e de código aberto (MIT)**

Auto Edit, sincronização multicâmera, silêncios, cortes, legendas animadas, títulos, efeitos sonoros, presets e mixagem — dentro do Adobe Premiere Pro.

Premiere Pro 2022 ou mais novo · Windows e macOS · Português, English, Español

> **Em uma frase:** abra o painel, importe o SRT da transcrição do Premiere, escolha o template das legendas e clique em **Executar Auto Edit**. Cada ferramenta também funciona sozinha na sua aba.

## Sumário

0. Instalação
1. Conhecendo o painel
2. Auto Edit
3. Auto Edit — configurações das etapas
4. Sincronizar câmeras e áudio
5. Remover silêncios
6. Cortes (Auto Cut)
7. Sound FX — biblioteca e SFX automático
8. Transcrição
9. Legendas — 4 passos
10. Legendas — estilo, onde colocar e Re-transcrever
11. Títulos animados
12. Áudio — Auto Ducking e Normalizar
13. Presets e transições
14. Animação de texto
15. Motion Presets
16. Configurações
17. Desfazer, segurança e dúvidas comuns
18. Glossário — os termos em português
19. Dicas: templates do After Effects, nome e cargo, créditos

---

## 0. Instalação

O OpenEdit FX **não tem serial, período de teste nem ativação**. Tudo vem liberado.

1. Feche o Premiere Pro.
2. Dê duplo clique em **`INSTALAR - Windows.bat`** (Windows) ou **`INSTALAR - macOS.command`** (macOS — na primeira vez, botão direito › Abrir).
3. Abra o Premiere: **Janela › Extensões › OpenEdit FX**.

O instalador espera o Premiere fechar, copia o plugin para a pasta do seu usuário e libera extensões não assinadas. Se algo der errado, veja o arquivo **COMO INSTALAR.html** › Problemas comuns.

Para remover: **`DESINSTALAR - Windows.bat`** ou **`DESINSTALAR - macOS.command`**.

---

## 1. Conhecendo o painel

Cabeçalho, abas, busca, rodapé e as funções que valem para todas as áreas.

![Tela inicial: cada card é uma ferramenta. A estrela ★ guarda nos Favoritos. Em cima ficam as abas; embaixo, o rodapé com a sequência aberta.](img/pt/01-inicio.png)

| Parte | Para que serve |
|---|---|
| Cabeçalho | Nome e versão, busca de ferramentas (digite “whoosh”, “legenda”, “zoom”…), botão de idioma PT / EN / ES, link para a página do projeto e Configurações (engrenagem). |
| Abas | Todas, Favoritos, Auto Edit, Silêncios, Tomadas repetidas, Cortes, B-roll, Sound FX, Legendas, Transcrição, Áudio, Sincronizar, Motion Presets, Animação de texto, Presets e transições e Configurações. Passe o mouse para ver o nome. |
| Rodapé | Atalhos para Transcrever, Importar SRT e Legendas; à direita, a sequência ativa (resolução, fps, duração) e as trilhas que o plugin vai usar. |
| Barra Desfazer | Aparece no topo de cada área depois de uma ação, com a hora e o botão Desfazer. Guarda as 5 últimas ações por área. |
| Ícone ? | Ao lado de cada opção: explica o que ela faz. |

**Todas e Favoritos.** A aba Todas mostra cada ferramenta num card com uma frase do que ela faz. A estrela ★ manda a ferramenta para Favoritos.

**Idiomas, tema e tamanho.** O painel troca entre português, inglês e espanhol pelo botão do topo. Em Configurações há tema Escuro, Grafite e Claro. O layout se adapta à largura do painel: estreito vira uma coluna; largo mostra as opções lado a lado.

---

## 2. Auto Edit

Faz a edição inteira de uma vez: sincroniza, corta, legenda, coloca títulos, zoom e mixa o áudio. Você escolhe as etapas.

![Auto Edit: ligue ou desligue cada etapa e rode tudo de uma vez.](img/pt/06-auto-edit.png)

**Como usar**

1. **Monte a sequência** com o vídeo e a voz (e, se tiver, câmeras extras, gravador e música).
2. **Importe o SRT** da transcrição do Premiere (veja Transcrição) — necessário para vícios de linguagem, legendas e títulos.
3. **Ligue as etapas** que quer na lista; as que têm configuração própria abrem um quadro logo abaixo.
4. **Escolha o template** das legendas em *3. Estilo* (é o mesmo da aba Legendas) e o idioma do texto.
5. **Clique em Executar Auto Edit** e confirme. A linha do tempo do progresso mostra cada etapa; no fim aparece um resumo.

**As 10 etapas (nesta ordem)**

| Etapa | O que faz |
|---|---|
| 1. Sincronizar câmeras e áudio | Roda antes de tudo, como uma fase separada — igual à aba Sincronizar. |
| 2. Remover silêncios | Tira as pausas longas em todas as trilhas destravadas, mantendo tudo sincronizado. |
| 3. Cortar vícios de linguagem | “ãh”, “é…”, “hum”, “tipo”, “né” e palavras repetidas (“eu eu”). Vai no mesmo corte dos silêncios. |
| 4. Cortar tomadas repetidas | Quando a pessoa erra e recomeça a frase, fica só a última tomada. Só corta as repetições quase idênticas com tempo exato; as outras você confere na aba Tomadas repetidas. |
| 5. Detectar cortes | Divide os clipes nas pausas da fala. |
| 6. Corte multicâmera automático | Troca de câmera conforme quem está falando (desligado por padrão). |
| 7. Auto Zoom | Zoom em alguns takes: rápido, médio ou suave. |
| 8. Criar legendas | Legendas MOGRT com o template e estilo da aba Legendas. |
| 9. Títulos animados | Frases de impacto em MAIÚSCULAS com o template de título. |
| 10. Auto Ducking | Abaixa a música quando há fala. |
| 11. Normalizar áudio | Deixa a fala num nível constante (desligado por padrão). |

> **Dica:** antes de mexer na timeline o plugin pede confirmação e faz uma cópia da sequência na bin **OpenEdit FX Backups**. O botão Desfazer volta tudo de uma vez. Se uma etapa de acabamento falhar (por exemplo, sem template de legenda), ela fica vermelha e o Auto Edit continua; o resumo lista os avisos.

---

## 3. Auto Edit — configurações das etapas

### Vícios de linguagem

A transcrição acha a palavra e o áudio acha onde ela começa e termina: o corte vai de pausa a pausa. Só sai o que tem pausa clara dos dois lados, para não picotar a fala.

| Opção | O que faz |
|---|---|
| Palavras e expressões | Lista por idioma (PT: tipo, né, ahn, ãh, hum, é…). Clique numa palavra para ligar/desligar, × para tirar, campo + para acrescentar, ↺ para voltar ao padrão. |
| Hesitações | ah, eh, hum, hmm, mm, uh… (“a”, “e”, “um” e “há” nunca contam). |
| Palavras repetidas | “eu eu”, “que que” — sai a primeira. |

### Corte multicâmera automático

Precisa das câmeras sincronizadas, uma por trilha de vídeo, e um microfone por pessoa, cada um na sua trilha de áudio. A cada 10 ms o plugin mede quem está falando (o vazamento de um microfone no outro não confunde).

| Opção | O que faz |
|---|---|
| Pessoa 1, 2… (até 4) | Microfone (trilha de áudio) e câmera (trilha de vídeo) de cada pessoa. Já vem preenchido com as trilhas da timeline. |
| Câmera geral | Plano aberto usado quando duas pessoas falam juntas. Opcional. |
| Ritmo dos cortes | Calmo (plano mínimo 3 s), Normal (2 s) ou Rápido (1,2 s). Falas curtas (“sim”, “uhum”) não trocam a câmera. |
| Variar com a câmera geral | Em falas longas, mostra a geral por alguns segundos no meio. |

O corte entra 0,2 s antes de a pessoa começar a falar e o silêncio mantém o plano. Os planos fora do ar ficam **desativados** — nada é apagado: reative um pedaço na timeline para trocar o plano à mão.

### Auto Zoom

| Opção | O que faz |
|---|---|
| Velocidade | Rápido (punch de ~0,2 s), Médio (rampa de ~0,7 s) ou Suave (empurra devagar o take inteiro). |
| Quantidade de zooms | Poucos, Médio ou Muitos. Nunca em dois takes seguidos; alterna aproximar e afastar. |
| Formatos | Escala relativa à do clipe: funciona em horizontal, vertical, 1:1 e 4K. Clipe já animado não é tocado. |

---

## 4. Sincronizar câmeras e áudio

Alinha várias câmeras e áudios externos (gravador, lapela, celular) pela forma de onda, com precisão abaixo de 1 milissegundo.

1. **Coloque tudo na timeline** — câmeras e áudios em qualquer posição, de preferência cada câmera na sua trilha.
2. **Clique em Analisar** (ou ligue *Usar só os clipes selecionados* para sincronizar só uma parte).
3. **Confira a lista** — cada fonte mostra o deslocamento e a confiança (alta, média ou baixa). A referência é o áudio externo mais longo; clique no círculo de outra fonte para trocar.
4. **Clique em Sincronizar** — os clipes são movidos (vídeo no quadro exato, áudio externo na amostra), sem mexer na referência.

| Opção | O que faz |
|---|---|
| Usar só os clipes selecionados | Sincroniza só o que estiver selecionado na timeline. |
| Desativar o áudio das câmeras | Quando há áudio externo, deixa o som das câmeras desligado. |

**Como funciona:** o plugin compara os ataques sonoros de cada fonte, acha o atraso por correlação cruzada (segundos ou minutos de diferença) e faz o ajuste fino na própria forma de onda em 8 trechos. Uma fonte sem som em comum com a referência é alinhada em cadeia, por outra já sincronizada.

**Depois, para editar em multicâmera:** selecione os clipes sincronizados › Clipe › Aninhar › botão direito na sequência aninhada › Multicâmera › Ativar. Ou deixe o Corte multicâmera automático do Auto Edit fazer as trocas.

> **Atenção:** câmera que está só como vídeo na timeline precisa do ffmpeg para o plugin ler o áudio do arquivo.

---

## 5. Remover silêncios

Detecta as pausas pelo volume do áudio e remove os trechos, fechando os buracos em todas as trilhas destravadas.

![Remover silêncios: escolha a trilha da voz, analise e confira antes de aplicar.](img/pt/08-silencios.png)

1. **Escolha o trecho** (sequência inteira ou entre os pontos In e Out) e a trilha analisada.
2. **Clique em Analisar** — a forma de onda mostra os silêncios em vermelho. Mexer nos ajustes recalcula na hora.
3. **Clique em Remover** e confirme.

| Opção | O que faz |
|---|---|
| Trilha analisada | Automático (voz) escolhe a trilha da fala. Com música de fundo, analise só a trilha da voz. |
| Não cortar a música | A trilha de música continua inteira. Trilhas travadas também são preservadas. |
| Backup automático | Duplica a sequência antes de qualquer alteração. |
| Sensibilidade | 1 a 10. Mais alta encontra pausas mais suaves. |
| Silêncio mínimo | Pausas menores que isso ficam. |
| Limite de volume | Automático (entre o ruído e a fala) ou manual em dB. |
| Margens de segurança | Milissegundos preservados antes e depois da fala. Aumente se as palavras estiverem sendo cortadas. |

**Como funciona:** vídeo, voz, títulos e SFX andam juntos — o plugin corta nas bordas, apaga os pedaços de silêncio e puxa cada clipe para a esquerda pela soma dos trechos anteriores.

### Tomadas repetidas (a pessoa errou e repetiu a frase)

Quando alguém grava falando, é comum errar, parar e começar a frase de novo. Cada tentativa é uma **tomada** (em inglês, *take*). Esta ferramenta acha essas repetições e deixa **só a última tomada**, que normalmente é a certa.

![Tomadas repetidas: a lista mostra o que sai (riscado) e o que fica, com o tempo de cada trecho.](img/pt/11-tomadas.png)

**Exemplo.** A pessoa disse: “Hoje eu vou mostrar como… é… Hoje eu vou mostrar como editar mais rápido.” O plugin corta “Hoje eu vou mostrar como… é…” e fica só “Hoje eu vou mostrar como editar mais rápido.” Também funciona com várias tentativas seguidas (“O primeiro passo é abrir o… O primeiro passo é… O primeiro passo é abrir o painel”): saem as duas primeiras.

**Antes de começar:** importe o SRT da transcrição (seção 8). A ferramenta lê o texto para achar as repetições.

**Passo a passo**

1. Abra a aba **Tomadas repetidas** (ícone de duas setas em círculo) ou procure “tomada” na busca.
2. Escolha o **Rigor**:

| Opção | Quando usar |
|---|---|
| **Rigoroso** | Só repetições quase idênticas. Menos itens, quase nenhum engano. |
| **Normal** (recomendado) | Equilíbrio. |
| **Solto** | Acha também tentativas com mais palavras diferentes. Confira com mais atenção. |

3. Clique em **Procurar tomadas repetidas**.
4. **Confira a lista.** Cada item mostra:
   - **Sai:** o trecho que será cortado (riscado);
   - **Fica:** o começo da tomada que fica;
   - o tempo na timeline e quantos segundos saem;
   - **Tempo exato** (verde): o corte cai no começo de um bloco da transcrição, então o tempo é preciso;
   - **Tempo aproximado** (amarelo): o corte cai no meio de um bloco e o tempo da palavra é estimado. Esses itens vêm **desmarcados**: ouça antes de marcar.
5. Para ouvir, clique em **▶** no item: a agulha vai para 1 segundo antes do trecho. Aperte **espaço** no Premiere.
6. Desmarque o que não quer cortar e clique em **Cortar N marcadas**. O corte vale para todas as trilhas, sem perder a sincronia, e a transcrição é ajustada para as legendas continuarem certas.

> **Não é erro, é estilo?** Frases parecidas de propósito (“Eu acho que isso é bom. Eu acho que aquilo é ruim.”) não são cortadas: o plugin só considera repetição quando a primeira tentativa aparece quase inteira, na mesma ordem, no começo da segunda.

> **No Auto Edit:** ligue a etapa **Cortar tomadas repetidas**. Ali só saem as repetições quase idênticas com tempo exato; as outras ficam para você conferir nesta aba. **Errou?** Use o Desfazer do painel ou Ctrl+Z.

---

## 6. Cortes (Auto Cut)

Encontra pontos de corte naturais e divide os clipes, sem apagar nada. Você confere a lista antes de aplicar.

1. **Escolha onde cortar** — Pausas na fala, Fim de cada frase (SRT) ou Mudança de cena (vídeo).
2. **Ajuste a precisão** e clique em Analisar cortes.
3. **Desmarque** os cortes que não quer e clique em Aplicar.

| Opção | O que faz |
|---|---|
| Sensibilidade | Mais alta encontra pausas mais suaves. |
| Limite de cena | Mais baixo detecta mudanças menores na imagem (modo cena). |
| Pausa mínima | Só corta em pausas maiores que isso. |
| Clipe mínimo | Nunca cria clipes menores que isso. |
| Margens | O corte fica dentro da pausa, respeitando essas margens. |

> **Atenção:** Mudança de cena precisa do ffmpeg instalado. Fim de frase usa o SRT importado.

### B-roll da pasta (imagens de apoio automáticas)

**B-roll** são as imagens de apoio que aparecem por cima de quem está falando, para ilustrar o assunto. Exemplo: a pessoa diz “fomos para a praia” e, por 3 segundos, aparece um vídeo de praia. Programas pagos fazem isso com bancos de imagens na internet. O OpenEdit FX usa **as suas próprias pastas** de vídeos e fotos, sem internet e sem assinatura.

![B-roll da pasta: a pasta com seus arquivos e as opções.](img/pt/12-broll.png)

**Como o plugin escolhe o clipe.** Ele lê o **nome dos arquivos** e o **nome das pastas**. Quando uma palavra da fala aparece no nome, o arquivo entra naquele momento.

| A fala diz | Arquivo na pasta | Entra? |
|---|---|---|
| “fomos para a **praia**” | praia-por-do-sol.mp4 | Sim |
| “as **praias** do Nordeste” | praia-por-do-sol.mp4 | Sim (plural não atrapalha) |
| “voltei para o **escritório**” | escritorio computador.mov | Sim (acento não atrapalha) |
| “a **viagem** foi ótima” | Viagem/aviao-decolando.mp4 | Sim (vale o nome da pasta) |
| “o **carro** quebrou” | (nenhum arquivo com “carro”) | Não: nada entra ali |

> **Dica para nomear:** use palavras que descrevem a cena, separadas por hífen, espaço ou sublinhado: “cachorro-correndo-parque.mp4”, “cafe xicara mesa.jpg”. Palavras como “4K”, “HD”, “final” e números são ignoradas. Quanto melhor o nome, melhor a escolha.

**Antes de começar:** importe o SRT da transcrição (seção 8). O plugin precisa saber o que é falado e quando.

**Passo a passo**

1. Abra a aba **B-roll** (ícone de uma foto com montanha) ou procure “b-roll” ou “apoio” na busca.
2. Em **Pastas de B-roll**, clique em **Adicionar pasta** e escolha a pasta (pode ser um HD externo) onde ficam seus vídeos e fotos. As subpastas também são lidas. Embaixo aparece quantos vídeos e imagens foram encontrados. Se você colocar arquivos novos depois, clique em **Reescanear**.
3. Ajuste as **Opções**:

| Opção | O que faz |
|---|---|
| **Duração de cada B-roll** | Quanto tempo cada imagem de apoio fica na tela (padrão: 3 s). |
| **Intervalo mínimo entre B-rolls** | Tempo mínimo entre um B-roll e o próximo, para quem fala não ficar coberto o tempo todo (padrão: 8 s). |
| **Máximo de B-rolls** | Limite de clipes no vídeo inteiro. |
| **Sem som do B-roll** | Ligado (recomendado): o áudio do clipe de apoio é tirado e só a voz continua. |
| **Preencher a tela** | Ligado: o clipe é aumentado para cobrir o quadro todo, sem faixas pretas (útil para vídeo vertical com B-roll horizontal). |

4. Clique em **Procurar onde entra B-roll**.
5. **Confira a lista.** Cada item mostra a miniatura do clipe, o tempo na timeline, a palavra que combinou (em destaque no meio da frase) e o arquivo escolhido. Passe o mouse sobre a miniatura de um vídeo para vê-lo tocar.

![A lista: tempo, palavra encontrada, frase e o clipe que vai entrar.](img/pt/13-broll-lista.png)

6. Se houver mais de um arquivo para a mesma palavra, aparece uma lista para **trocar o clipe**. Clique em **▶** para levar a agulha até o trecho e conferir no Premiere.
7. Desmarque o que não quer e clique em **Inserir N B-rolls**.

**O que acontece na timeline.** Cada clipe entra numa **trilha de vídeo livre acima do vídeo principal** (V2, V3…), no momento da palavra, com a duração escolhida. O plugin escolhe uma trilha em que a trilha de áudio de mesmo número também esteja livre, para **nunca apagar a sua música ou a sua voz**; se não houver, ele cria trilhas novas. Os arquivos vão para a pasta **OpenEdit FX B-roll** no painel Projeto. Nada do seu vídeo é cortado ou apagado.

> **Errou ou não gostou?** Use o Desfazer do painel (desfaz todos os B-rolls de uma vez) ou apague o clipe na timeline. **Nenhum resultado?** Os nomes dos arquivos não têm nenhuma palavra que aparece na fala. Renomeie alguns arquivos com palavras do assunto do vídeo.

---

## 7. Sound FX — biblioteca e SFX automático

### Biblioteca

Lê os sons do pack do plugin (`packs/Sound Effects`) e as pastas que você adicionar. Na primeira vez varre tudo em segundo plano; depois só lê arquivos novos ou alterados. Dezenas de milhares de arquivos funcionam.

| Opção | O que faz |
|---|---|
| Categorias automáticas | Whoosh, Hit, Impact, Rise, Transition, Bass drop, Click, Glitch, Pop, Swoosh, UI, Cinematic — pelo nome do arquivo e da pasta. Dá para trocar no seletor de cada som. |
| ▶ / ★ / + | Tocar no painel, favoritar, colocar no playhead. |
| Adicionar selecionados | Marque vários e eles entram em sequência, um após o outro. |
| Limpar SFX | Remove só os sons que o plugin colocou. |

### SFX automático

| Gatilho / ajuste | Som escolhido |
|---|---|
| Cortes e transições | whoosh/swoosh começando um pouco antes do corte. |
| Entrada de textos e títulos | click/pop — ou hit/glitch/whoosh conforme o nome do template. |
| Palavras fortes na fala | hit/impact em números e palavras de ênfase. |
| Espaço mínimo / volume | Distância entre sons e volume em dB. Os arquivos se alternam e os favoritos têm preferência. |

Clique em **Preview** para ver a lista tempo → som (▶ para ouvir, ✕ para tirar) e depois em **Gerar SFX**. Os sons vão para a trilha **SFX** (nome configurável); se ela não existir, o plugin cria.

---

## 8. Transcrição

O plugin usa a transcrição do próprio Premiere — gratuita, no seu computador, sem chave de API.

![Transcrição: o passo a passo do Premiere aparece no próprio painel. As palavras destacadas são as “fortes”, usadas em títulos e SFX.](img/pt/07-transcricao.png)

1. **Abra o painel Texto** — menu Janela › Texto, aba Transcrição.
2. **Clique em Transcrever sequência** — escolha o idioma e a trilha da voz.
3. **Crie as legendas e exporte o SRT** — na aba Legendas, menu ••• › Exportar para arquivo SRT.
4. **Importe o SRT aqui** — na aba Transcrição ou no botão Importar SRT do rodapé.

O plugin transforma o SRT em texto com o tempo de cada palavra e usa isso para legendas, títulos animados, cortes por frase, vícios de linguagem e SFX em palavras fortes.

| Opção | O que faz |
|---|---|
| Idioma do texto | Português, inglês ou espanhol: define as palavras fortes e a lista de vícios de linguagem. |
| Copiar texto | Copia a transcrição inteira. |
| Criar legendas | Leva direto para a aba Legendas. |

> **Dica:** importe o SRT da sequência original, antes de remover silêncios. Depois dos cortes, o plugin ajusta os tempos sozinho. SRT de outros programas também funciona.

---

## 9. Legendas — 4 passos

Legendas animadas com MOGRT: importe o texto, ajuste, escolha o visual e coloque na timeline.

![Aba Legendas: cada passo é uma faixa que abre e fecha. O resumo à direita mostra o que já foi escolhido.](img/pt/02-legendas-arquivo.png)

**1. Arquivo** — arraste ou escolha um `.srt`, `.vtt` ou `.csv`. Se já importou a transcrição, ela aparece aqui.

**2. Texto**

| Opção | O que faz |
|---|---|
| Manter como está / Reorganizar | Usa os blocos do arquivo ou refaz a divisão. |
| Caracteres por legenda | Limite de letras por linha (o plugin também respeita a largura real do template). |
| Linhas por legenda | 1 a 6, cada uma num campo de texto do template. |
| Duração máx. / Pausa p/ dividir | Quebra blocos longos e separa nas pausas. |
| Palavra por palavra | Uma palavra por legenda, no ritmo da fala (estilo TikTok/Reels). |
| Remover pontuação / quebras, MAIÚSCULAS | Ajustes de texto. |

Clique no texto da lista para corrigir; use “ / ” para quebrar a linha. Clique no tempo para ir até ele na timeline.

**Como funciona:** nenhuma linha estoura a tela — o limite é calculado pela largura da composição do MOGRT, pelo tamanho da fonte e pela largura real das letras. Se uma linha ainda ficar larga, só aquele clipe é reduzido.

---

## 10. Legendas — estilo, onde colocar e Re-transcrever

**3. Estilo**

![Passo 3. Estilo: a biblioteca de templates. O selo AE marca os templates feitos no After Effects; os filtros logo acima separam os que funcionam sem ele.](img/pt/03-legendas-estilo.png)

| Opção | O que faz |
|---|---|
| Biblioteca | Escolha o MOGRT (filtros por pasta e proporção 16:9 / 9:16 / 1:1, busca, − / + para o tamanho das prévias). O painel mostra os controles do próprio template: cores, tamanhos, caixa, alinhamento e fonte. |
| Linha 1, 2… | Liga cada linha da legenda a um campo de texto do template. Apagar campos não usados deixa os outros vazios. |
| Fonte | Lista as fontes instaladas. Troca só a fonte; o resto do design continua. Aviso quando a fonte do template não está instalada. |
| Da timeline | Estilize um MOGRT no painel Gráficos essenciais, selecione o clipe e clique em Pegar estilo: todas as legendas saem iguais. |
| Legenda nativa | Cria uma trilha de legendas do próprio Premiere. |

**4. Onde colocar**

| Opção | O que faz |
|---|---|
| Trilha de vídeo | Trilha nova ou existente. |
| Perguntar antes de sobrescrever | Avisa se já houver clipes na trilha. |
| Encaixar no quadro | Caber inteiro na tela, preencher a largura ou tamanho original — ajusta templates 4K, verticais ou quadrados à sua sequência. |

Clique em **Adicionar N legendas**. Depois: *Atualizar estilo na trilha* reaplica o estilo atual mantendo o texto; *Copiar / Colar estilo* passa o visual de um MOGRT para os selecionados.

### Qual template funciona? (selo AE)

Alguns templates `.mogrt` são feitos no **Premiere** e outros no **After Effects** (outro programa da Adobe). O plugin descobre isso sozinho e mostra na biblioteca:

| O que você vê | O que significa |
|---|---|
| Card **sem selo** | Feito no Premiere. Funciona sempre. |
| Selo **AE** roxo | Feito no After Effects, e o After Effects está instalado: funciona. |
| Selo **AE** vermelho | Feito no After Effects, mas ele **não** está instalado: o Premiere vai mostrar um erro. Escolha outro ou instale o After Effects. |
| Filtros **Todos / Funciona sem After Effects / Precisa do After Effects** | Aparecem acima da busca quando há templates do After Effects. Clique em “Funciona sem After Effects” para ver só os que não dependem dele. |

> **Segurança:** se você escolher um template com selo vermelho e clicar em Adicionar, o plugin **não** começa: ele avisa antes, em vez de deixar o Premiere abrir um aviso de erro para cada legenda.

### Fonte que falta: instalar com um clique

Cada template usa uma ou mais **fontes** (o tipo de letra). Se a fonte não estiver instalada no seu computador, o Premiere troca por outra e o visual fica diferente do da prévia. O OpenEdit FX avisa e resolve isso para você:

![Aviso de fontes que faltam na biblioteca, com o botão Instalar.](img/pt/10-fontes.png)

- **Na biblioteca:** um aviso amarelo mostra quantas fontes faltam e o botão **Instalar as N fontes que faltam**.
- **No template escolhido:** o aviso “Fonte do template não instalada” tem o botão **Instalar fontes**.
- **Nos cards:** o ícone **(i)** amarelo marca os templates com fonte faltando.

**O que acontece quando você clica:**

1. O plugin mostra quais fontes vai procurar e pede confirmação.
2. Procura primeiro **dentro do pack**: muitos packs trazem os arquivos de fonte (`.ttf` ou `.otf`) numa pasta “Fonts”.
3. Depois procura nas **suas pastas de fontes** (veja abaixo), se você tiver salvo alguma.
4. O que ainda faltar ele procura no **Google Fonts**, a biblioteca de fontes gratuitas do Google (precisa de internet). Fontes muito usadas em templates, como Anton, Montserrat, Archivo Black, Titan One e IBM Plex Mono, estão lá.
5. Instala **só para o seu usuário**, sem pedir senha de administrador.
6. Mostra o resultado: as fontes instaladas, as que não encontrou (com um link para procurar na internet) e os links de fontes que vieram com o pack (por exemplo, um arquivo “Font links.txt”).

> **Importante:** depois de instalar, **feche e abra o Premiere**. Ele só enxerga fontes novas quando reinicia.

> **Tem um HD só de fontes?** Na janela de resultado, clique em **Procurar numa pasta do PC…** e escolha a pasta (por exemplo, o HD externo). O plugin procura em todas as subpastas e instala o que achar. A primeira busca lê todos os arquivos e pode levar alguns minutos num HD grande; depois o índice fica guardado e as próximas buscas são rápidas. A pasta fica salva e entra automaticamente nas próximas instalações (com o HD conectado). Para tirar uma pasta da lista, clique no **×** ao lado dela. Fontes dentro de arquivos `.zip` não são lidas: descompacte antes.

> **Fonte não encontrada?** Muitas fontes de templates são pagas ou “só para uso pessoal” e não estão no Google Fonts. Baixe no site da fonte, dê dois cliques no arquivo `.ttf` ou `.otf` e clique em **Instalar**. Ou escolha outra fonte no campo **Fonte** do template.

### Re-transcrever legendas

Troca as legendas que já estão na timeline por novas com o template escolhido agora — mesmos tempos, mesma trilha.

1. **Escolha o novo template** no passo 3.
2. **Escolha o texto** — Das legendas atuais (mantém correções feitas à mão) ou Da transcrição (refaz com as opções do passo 2).
3. **Clique em Re-transcrever** e confirme.

Só as legendas MOGRT da trilha escolhida são trocadas; outros clipes ficam. Se o arquivo do novo template não existir, nada é apagado.

### Exemplo completo: sua primeira legenda

Um teste do começo ao fim, com **um template só**, para entender o caminho. Para legendar, você precisa de duas coisas: o **texto** (arquivo SRT, feito pelo Premiere) e o **visual** (arquivo MOGRT, o modelo de animação).

**Preparação (uma vez só).** Crie uma pasta, por exemplo `D:\Legendas teste`, e coloque nela **um único** arquivo `.mogrt`. Se o vídeo é vertical (celular), use um template **9x16**; se é horizontal, **16x9**.

**Parte 1 — gerar o texto no Premiere**

1. Abra a sequência do vídeo.
2. Menu **Janela › Texto**, aba **Transcrição** › **Transcrever sequência** › idioma **Português** › OK. O Premiere escreve tudo o que foi falado.
3. Clique em **Criar legendas** › OK.
4. Na aba **Legendas** do painel Texto, clique em **•••** (três pontinhos) › **Exportar para arquivo SRT** e salve, por exemplo, como `meu-video.srt`.

**Parte 2 — aplicar o visual no OpenEdit FX (aba Legendas)**

1. **1. Arquivo de legendas:** arraste o `meu-video.srt`. A lista de frases aparece.
2. **3. Estilo:** clique no botão **+** (Adicionar pasta), ao lado da busca, e escolha `D:\Legendas teste`. Só o seu template aparece: clique nele.
3. **4. Onde colocar:** deixe **Nova trilha**.
4. Clique em **Adicionar N legendas**. As legendas entram na timeline já animadas.

> **Não gostou?** Use o botão Desfazer do painel. Para testar outro visual, coloque outro `.mogrt` na pasta, escolha-o no passo 3 e clique em **Re-transcrever**: o texto e os tempos continuam, só o visual muda.

> **Erro "Este arquivo SRT está vazio ou mal formatado"?** Você soltou um `.mogrt` (o visual) no campo 1. O campo 1 só aceita o texto: `.srt`, `.vtt` ou `.csv`.

---

## 11. Títulos animados

Encontra as frases de maior impacto da fala e cria títulos em MAIÚSCULAS com o template escolhido. Fica no fim da aba Legendas (e é a etapa 8 do Auto Edit). O plugin pontua as frases por números, palavras de ênfase (“nunca”, “grátis”, “horas”…) e palavras longas.

![Títulos animados fica no fim da aba Legendas.](img/pt/05-titulos-animados.png)

| Opção | O que faz |
|---|---|
| Template do título | O MOGRT usado nos títulos. |
| Quantidade de títulos | Poucos (≈ 1 a cada 30 s), Médio (15 s) ou Muitos (8 s). |
| Preview | Lista os títulos com o tempo antes de criar. |
| Criar títulos | Coloca os títulos numa trilha livre. |

> **Dica:** no SFX automático, templates com “glitch” no nome recebem som de glitch; “impact”, “bold” ou “hit” recebem hit; “fast”, “quick” ou “whip” recebem whoosh.

---

## 12. Áudio — Auto Ducking e Normalizar

Trabalham só com keyframes e ganho dos clipes. Seus arquivos de áudio não são alterados.

**Auto Ducking**

| Opção | O que faz |
|---|---|
| Trilha de voz / música | Detectadas automaticamente, ou escolha à mão. |
| Quanto abaixar | -6 a -18 dB. -12 dB funciona para a maioria das falas com música. |
| Ataque / Retorno | Tempo para a música descer e voltar (ms). |

*Analisar* mostra quantos trechos de voz foram encontrados; *Aplicar ducking* cria os keyframes de volume na música (pausas curtas são unidas para a música não “bombear”).

**Normalizar**

| Opção | O que faz |
|---|---|
| Trilha | A trilha da fala. |
| Nível alvo da fala | -18 dB é um bom padrão para YouTube e redes. O pico fica sempre abaixo de -1 dB. |

---

## 13. Presets e transições

Biblioteca dos packs de efeitos (transições, shakes, glitches, looks, sound design) com prévia em vídeo e som. Cole o pack inteiro em `packs/Presets/` e ele aparece sozinho, com filtros de Pack e Categoria, busca, favoritos e *Tocar todos*.

| Opção | O que faz |
|---|---|
| Duplo clique | Aplica no playhead: o efeito entra em trilhas livres, sem cobrir o seu material, e é ajustado ao tamanho da sequência (vertical, quadrado, 4K). |
| Botão direito | Aplicar (copiar e colar), aplicar como camada de ajuste, só importar, favoritar, mostrar na pasta. |
| Ajustar ao quadro / Som | Liga o encaixe automático e o som do efeito. |

> **Atenção:** a aplicação usa copiar/colar do Premiere (é o único jeito de trazer camada de ajuste, efeitos e keyframes intactos). Não mexa no teclado e no mouse durante os ~2 s. No macOS, permita o Premiere em Ajustes do Sistema › Privacidade e Segurança › Acessibilidade.

**Movimentos rápidos:** Zoom suave, Punch in, Punch out, Camera shake, Pan, Rotação, Speed ramp, Motion blur, Escala, Centralizar e Reset — com intensidade de 1 a 10, nos clipes selecionados.

**Clonar estilo:** selecione o clipe A e clique em Copiar estilo; selecione os clipes B, C, D e clique em Colar estilo. Escolha o que levar: Movimento, Opacidade, Cor (Lumetri), Transformar e demais efeitos — com valores e keyframes.

---

## 14. Animação de texto

Troca títulos e textos da timeline por versões animadas (Decode, Fade, Position, Scale, Skew, Tracking…).

1. **Selecione os textos** na timeline (títulos/legendas MOGRT ou texto feito com a ferramenta Texto).
2. **Passe o mouse nos cards** para ver a animação e clique para escolher.
3. **Duplo clique ou Aplicar no texto selecionado** — cada texto é trocado pela animação, no mesmo lugar e com a mesma duração, levando o texto.

| Opção | O que faz |
|---|---|
| Manter estilo do texto | Leva fonte, tamanho, cor e posição do texto original. |
| Substituir o original | Desligado: a animação vai para uma trilha acima e o original fica desativado. |
| No playhead | Insere a animação numa trilha nova, sem texto selecionado. |
| − / + | Tamanho das prévias (fica salvo). |

Os templates vêm de `packs/Text Animation/`: os `.mogrt` em `mogrt/` e as prévias em `Preview/<categoria>/`.

---

## 15. Motion Presets

Animações de entrada e saída aplicadas nos clipes selecionados: 2D/3D Rotation, Blur, Flicker, Glitch, Position, Scale, Shake…

1. **Selecione um ou mais clipes** de vídeo na timeline.
2. **Escolha o modo** — Entrada, Saída ou Entrada + Saída.
3. **Duplo clique no preset** (ou Aplicar nos clipes selecionados).

A camada de ajuste animada é colada acima de cada clipe — no início (Entrada) ou terminando no fim dele (Saída) — e aparada para não passar do fim do clipe. Cada card tem selos IN/OUT; passar o mouse no selo mostra a prévia daquela variante.

> **Dica:** os presets são lidos de `packs/Motion Presets/`: arquivos `_IN` e `_OUT` são entrada e saída; sem sufixo, entrada.

---

## 16. Configurações

| Ajuste | O que faz |
|---|---|
| Idioma / Tema | Português, English, Español; Escuro, Grafite ou Claro. |
| Backup automático | Duplica a sequência antes de qualquer alteração. |
| Preview antes de aplicar | Mostra a lista de SFX antes de colocar na timeline. |
| Confirmar alterações | Pergunta antes de modificar a timeline. |
| Usar a pasta packs do plugin | Liga/desliga o conteúdo que vem com o plugin. |
| Pastas de SFX / MOGRT extras | Suas pastas, em qualquer disco. |
| Abrir pasta packs | Abre a pasta onde ficam os packs. |
| Nome da trilha de SFX | Se não existir, o plugin cria no fim. |
| Sensibilidade de áudio padrão | Valor inicial da sensibilidade nas análises de áudio. |
| Caminho do ffmpeg | Detectado automaticamente; só é necessário para mudança de cena e áudio de câmeras só com vídeo. |
| Projeto open source | *Página do projeto* e *Reportar problema* abrem o repositório no navegador. |
| Suporte | Gera um relatório de erros (.txt) para anexar ao reportar um problema. |
| Restaurar configurações | Volta tudo ao padrão (biblioteca e favoritos continuam). |

![Configurações: idioma, tema, pastas de templates e sons, e os links do projeto.](img/pt/09-configuracoes.png)

**Pastas de packs** — o plugin encontra sozinho o conteúdo dentro da pasta `packs` da extensão:

| Pasta | Conteúdo |
|---|---|
| `packs/Moght` | Templates MOGRT de legendas e títulos (um vídeo com o mesmo nome vira a prévia). |
| `packs/Sound Effects` | Efeitos sonoros (.wav .mp3 .aif .aiff .m4a). |
| `packs/Presets` | Packs de efeitos (.prproj + miniatura + prévia + som). |
| `packs/Text Animation` | Animações de texto (mogrt + Preview). |
| `packs/Motion Presets` | Animações de entrada e saída. |

Os dados do plugin (configurações, índice da biblioteca, cache) ficam em `%APPDATA%\OpenEditFX` (Windows) ou `~/Library/Application Support/OpenEditFX` (macOS).

---

## 17. Desfazer, segurança e dúvidas comuns

Nada do que o plugin faz é definitivo, e nenhuma mídia original é alterada.

**Desfazer em cada área.** Toda ação que mexe na timeline mostra a barra Desfazer no topo da área, com a última ação e a hora (guarda as 5 últimas por área).

- Se a ação **só acrescentou** clipes (SFX, legendas, títulos, presets), o Desfazer remove apenas esses clipes — o que você fez depois continua.
- Se ela **cortou, moveu ou apagou** (silêncios, cortes, Auto Edit, ducking, estilo, Re-transcrever), o Desfazer volta a sequência para a cópia feita antes; a versão com a ação fica na bin **OpenEdit FX Backups**.
- Tudo também fica no histórico do Premiere (Ctrl+Z / Cmd+Z).

| Situação | O que fazer |
|---|---|
| Legendas não são criadas no Auto Edit | Escolha um template em Legendas › 3. Estilo. Sem template, a etapa é pulada com aviso. |
| “Template 9:16 numa sequência 16:9” | O texto pode cortar nas laterais: escolha um template na mesma proporção da sequência. |
| Fonte do template não instalada | Clique em **Instalar fontes** no aviso (passo 3) e reinicie o Premiere. Se não achar, instale a fonte manualmente ou escolha outra no seletor de fonte. |
| Preset caiu no lugar errado | O plugin desfaz e tenta de novo sozinho. Se uma aplicação for interrompida, use Destravar trilhas. |
| Mudança de cena não funciona | Instale o ffmpeg ou informe o caminho em Configurações. |
| Sincronização com confiança baixa | Confira se as fontes gravaram o mesmo som; troque a referência para a fonte mais limpa. |
| O painel não aparece / abre em branco | Veja **COMO INSTALAR.html** › Problemas comuns. |

**Limites do Premiere.** O estilo da legenda nativa (fonte, cor) não é acessível por script — ajuste no painel Propriedades. A transcrição precisa ser feita no painel Texto e importada em SRT. O speed ramp aplica aceleração constante (1,5× a 2×). O script não cria a sequência multicâmera: o plugin alinha os clipes e você aninha com dois cliques.

## 18. Glossário — os termos em português

| No painel | O que significa |
|---|---|
| MOGRT (.mogrt) | Modelo de animação pronto (Motion Graphics Template): define cor, fonte e como o texto entra e sai. É o arquivo que você baixa de sites de templates. |
| SRT (.srt) | Arquivo de texto com o que foi falado e em que segundo. É o **conteúdo** da legenda; o MOGRT é o **visual**. |
| Template | Modelo. No plugin, quase sempre um MOGRT. |
| Legendas | O texto da fala inteira, do início ao fim do vídeo, normalmente na parte de baixo. |
| Títulos animados | Frases de **destaque** em letras grandes e MAIÚSCULAS. O plugin escolhe sozinho só as frases mais fortes (com números ou palavras como “nunca”, “grátis”) e mostra poucas vezes no vídeo. Não é a legenda completa. |
| Destaque de palavras | Pinta de outra cor as palavras importantes dentro da legenda. |
| Transcrição | Transformar a fala em texto. Quem faz é o Premiere, de graça, no seu computador. |
| Re-transcrever | Trocar o visual das legendas que já estão na timeline, mantendo o texto e os tempos. |
| Sequência | O vídeo que você está editando no Premiere (a timeline aberta). |
| Timeline | A linha do tempo da edição, onde ficam os clipes. |
| Trilha (V1, V2, A1…) | Cada linha da timeline. V = vídeo, A = áudio. |
| Clipe | Cada pedaço de vídeo, áudio ou texto colocado na timeline. |
| Bin | Pasta dentro do projeto do Premiere. |
| Auto Edit | Edição automática: roda várias etapas seguidas (silêncios, cortes, legendas, títulos, áudio). |
| Remover silêncios | Apagar os trechos sem fala. |
| Vícios de linguagem | “É…”, “tipo”, “né”: palavras de enchimento que o plugin pode cortar. |
| Tomada (take) | Cada vez que a pessoa grava a mesma frase. Quando erra e repete, a primeira tentativa é uma “tomada repetida”. |
| B-roll (imagens de apoio) | Vídeos ou fotos que aparecem por cima de quem fala para ilustrar o assunto: a pessoa fala de praia e aparece uma praia. |
| Multicâmera | Vídeo gravado com mais de uma câmera ao mesmo tempo. |
| Sincronizar | Alinhar câmeras e áudio para ficarem no mesmo tempo. |
| Auto Zoom | Aproximações automáticas na imagem para dar ritmo. |
| SFX | Efeitos sonoros (whoosh, hit, glitch…). |
| Whoosh / Hit / Glitch | Som de passagem rápida / som de impacto / som de falha digital. |
| Ducking | Abaixar a música sozinho quando alguém fala. |
| Normalizar | Deixar o volume de todos os clipes no mesmo nível. |
| Preset | Efeito pronto para aplicar num clique (tremida, zoom, transição). |
| Motion Presets | Animações prontas de entrada e saída para os clipes. |
| Animação de texto | Efeitos aplicados num texto que já existe na timeline. |
| Pack | Pacote de conteúdo (templates, sons ou presets) que você adiciona ao plugin. |
| 9x16 / 16x9 / 1x1 | Formato do vídeo: vertical (celular), horizontal (TV/YouTube) e quadrado. |
| Lower third (terço inferior) | Tarja na parte de baixo da tela com o nome e o cargo de quem fala. |
| Créditos | Texto no fim do vídeo com quem participou; normalmente sobe pela tela (rolagem). |
| Gráficos essenciais | Painel do Premiere (Janela › Gráficos essenciais) para procurar templates e editar textos. |
| After Effects | Outro programa da Adobe, de animação. Muitos templates .mogrt são feitos nele. |
| Track (rodapé do painel) | A trilha de vídeo onde o plugin vai trabalhar. |

## 19. Dicas: templates do After Effects, nome e cargo, créditos

### O OpenEdit FX funciona no After Effects?

**Não.** O OpenEdit FX roda só dentro do **Premiere Pro**. Ele usa, sim, templates `.mogrt` feitos no After Effects, mas com uma condição:

| Tipo de template | Funciona no Premiere? |
|---|---|
| Feito no **Premiere** | Sim, sem nada extra. |
| Feito no **After Effects** | Só com o **After Effects instalado** no mesmo computador (não precisa abrir). O Premiere usa o After Effects “por trás” para desenhar a animação. |

Sem o After Effects, o Premiere mostra o aviso **“Erro ao importar o modelo de animações… instale o After Effects”**. Isso acontece com qualquer template desse tipo, com ou sem o plugin.

> **Versão certa:** o After Effects precisa ser do **mesmo ano** do Premiere. Premiere 2026 usa o After Effects 2026; Premiere 2027 usa o After Effects 2027. Se você tem outro ano, o aviso continua.

**Duas saídas:** instale o After Effects pela Creative Cloud (se o seu plano inclui) **ou** use templates feitos no Premiere. Nos sites de templates, prefira os que dizem **“Premiere Pro”** e **“No plugins required”** e não citam “After Effects required”.

> **O aviso não fecha?** Quase sempre são vários avisos seguidos: o Premiere tenta colocar uma legenda de cada vez e cada tentativa abre o aviso de novo. Aperte **Enter** (ou clique em OK) várias vezes até parar. Se não acabar, feche o Premiere pelo **Gerenciador de Tarefas** (Ctrl+Shift+Esc › Adobe Premiere Pro › Finalizar tarefa). O que não estava salvo se perde, mas o Premiere guarda cópias na pasta **Adobe Premiere Pro Auto-Save**, dentro de Documentos.

### Nome e cargo de quem fala (lower third)

A tarja com o nome e o cargo de quem fala, na parte de baixo da tela, se chama **lower third** (“terço inferior”). O OpenEdit FX tem uma ferramenta só para isso: **aba Legendas › Nome e cargo (lower third)**, no fim da aba.

![Nome e cargo: galeria de templates com prévia, botão Importar .mogrt, campos, pessoas salvas e posição.](img/pt/04-nome-e-cargo.png)

**1. Escolha (ou importe) o template da tarja**

- A **galeria** mostra os templates com miniatura. Clique em um para escolher. Passe o mouse em cima para ver a animação, quando o template traz vídeo de prévia.
- O filtro **Parecem tarjas de nome** mostra só os templates cuja pasta ou nome tem “lower”, “third”, “tarja”, “nome” ou “cargo”. Clique em **Todos** para ver a biblioteca inteira. A **busca** procura pelo nome.
- Não tem nenhum template de tarja? Baixe um pack de “lower thirds” (arquivos `.mogrt`) e clique em **Importar .mogrt**. Escolha um ou mais arquivos: eles são copiados para a pasta de templates do OpenEdit FX e o primeiro já fica escolhido. O botão de **pasta** ao lado adiciona uma pasta inteira.
- Depois de escolher, aparece um **quadro de prévia** com o nome do template, se ele é do Premiere ou do After Effects e quantos campos de texto tem.

> **Atenção:** templates de **legenda** (por exemplo “Subtitle Maker”, com o campo “Paste SRT Here”) não são tarjas de nome. Eles funcionam, mas o visual é de legenda. Prefira um template de lower third.

**2. Confira os campos**

- **Campo do nome:** onde vai o nome.
- **Campo do cargo:** onde vai o cargo. O plugin já escolhe o segundo campo do template, se houver.
- Template com **um campo só**: o cargo fica como **“Num segundo clipe, abaixo do nome”**. O plugin coloca o nome no template e o cargo **num segundo clipe igual, logo abaixo**, em outra trilha. Assim nome e cargo **sempre** saem em linhas separadas.

**3. Digite e posicione**

1. **Nome** e **Cargo ou descrição**. Ex.: “Ana Souza” e “Diretora de Marketing”.
2. **Tempo na tela:** de 4 a 6 segundos é o normal.
3. **Posição:**

| Opção | O que faz |
|---|---|
| **Automática** (recomendada) | Se já houver **legenda** nesse trecho, a tarja **sobe** para não ficar em cima dela. Sem legenda, fica onde o template manda. |
| **Padrão do template** | Não mexe na posição. |
| **Um pouco mais acima** | Sobe sempre, com ou sem legenda. |
| **No alto da tela** | Leva a tarja para a parte de cima. |

4. Na timeline, **leve a agulha** (a linha azul vertical) até o momento em que a pessoa **começa a falar**.
5. Clique em **Inserir na agulha**. A tarja entra numa trilha de vídeo livre **acima** do vídeo (V2, V3…). Nada é apagado: ela nunca entra na mesma trilha das legendas.

**Pessoas salvas:** **Salvar pessoa** guarda nome e cargo na lista. Na próxima vez, um clique no nome preenche os campos; o **×** tira da lista.

> **Errou?** Use o Desfazer do painel ou Ctrl+Z. Para ajustar depois, clique na tarja na timeline e use o painel **Gráficos essenciais** (texto) ou **Controles de efeito › Movimento › Posição** (lugar na tela).

**Sem o plugin (pelo Premiere):** **Janela › Gráficos essenciais**, aba **Procurar**, busque “lower third”, arraste para uma trilha acima do vídeo e digite o texto na aba **Editar**.

### Créditos no final do vídeo

1. Vá para o **fim da timeline** (depois do último clipe, ou sobre os últimos segundos).
2. Use a ferramenta **Texto** (tecla **T**), clique na tela e digite os créditos, **um por linha** (ex.: “Edição — Ana Souza”).
3. No painel **Gráficos essenciais**, clique numa área vazia da lista de camadas e marque **Rolar**: os créditos sobem pela tela.
4. A velocidade depende da duração do clipe de texto: **estique o clipe** na timeline para rolar mais devagar.

> **Dica:** coloque os créditos numa trilha acima de tudo (V3 ou mais) e, se quiser fundo preto, deixe a trilha de vídeo vazia embaixo.

---

*OpenEdit FX é software livre sob a licença MIT. Contribuições, traduções e relatos de bugs são bem-vindos no repositório do projeto.*
