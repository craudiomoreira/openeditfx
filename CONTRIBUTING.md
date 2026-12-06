# Como contribuir com o OpenEdit FX

Obrigado por ajudar! Qualquer contribuição vale: relato de bug, tradução, documentação ou código.

## Relatar um problema

1. No painel: **Configurações › Suporte › Relatório de erros** — gera um arquivo `.txt` com sistema, versão e o log.
2. Abra uma *issue* no repositório com o arquivo, a versão do Premiere e os passos para reproduzir.

## Ambiente de desenvolvimento

1. Clone o repositório.
2. Crie um link da pasta `OpenEditFX/` para a pasta de extensões do CEP e ligue o `PlayerDebugMode` (veja o [README](README.md#desenvolvimento)).
3. Abra o Premiere › Janela › Extensões › OpenEdit FX.
4. DevTools: com o painel aberto, acesse `http://localhost:8098` no Chrome (precisa do arquivo `.debug` na raiz da extensão).

Recarregar depois de editar:

| Pasta | Como recarregar |
|---|---|
| `client/` | botão direito no painel › Recarregar |
| `host/` | feche e abra o painel |
| `node/` | feche e abra o painel |
| `locales/` | troque o idioma no botão PT/EN/ES |

Para ver só a interface, abra `OpenEditFX/client/index.html` num navegador (modo demonstração).

## Regras do código

- `host/*.jsx` é ExtendScript (ES3): sem `let`, `const`, arrow functions; mantenha os arquivos em ASCII (acentos como `\uXXXX`).
- `node/` não usa dependências externas — nada de `npm install` para o usuário final.
- Todo texto visível vai nos três arquivos de `locales/`.
- Toda ação que altera a timeline passa pelo sistema de Desfazer (`client/js/undo.js` + `host/undo.jsx`).

## Pull requests

- Um assunto por PR, com descrição do que muda e como testar.
- Atualize o `CHANGELOG.md`.
- Ao adicionar conteúdo em `packs/`, informe a licença dele.
