# Changelog

## 2.0.0 — OpenEdit FX (primeira versão open source)

Baseada no FX Master Premiere 1.6.8.

### Mudou
- **Novo nome:** OpenEdit FX (ID da extensão `org.openeditfx.premiere`). Pode ficar instalado junto com o FX Master antigo sem conflito.
- **Código aberto** sob licença MIT.
- **Sem licença:** removidos o teste de 15 dias, a tela de serial e a faixa de dias restantes. Tudo liberado desde o primeiro uso.
- **Instalação nova em 1 clique:** `INSTALAR - Windows.bat` / `INSTALAR - macOS.command` na raiz do pacote.
  - espera o Premiere fechar (em vez de abortar);
  - oferece remover o FX Master Premiere antigo (inclusive o da pasta do sistema);
  - instala na pasta do usuário — não precisa de administrador;
  - liga o `PlayerDebugMode` para CSXS 9 a 15 — o arquivo `Keys.reg` separado não é mais necessário;
  - mostra o progresso em 4 etapas e o que fazer no final.
- Botões "Loja"/"Comprar" trocados por **Página do projeto** e **Reportar problema** (endereços em `data/config.json`).
- Bins do projeto agora se chamam `OpenEdit FX Backups`, `OpenEdit FX SFX`, `OpenEdit FX Captions` e `OpenEdit FX (presets)`.
- Pasta de dados: `%APPDATA%\OpenEditFX` (Windows) e `~/Library/Application Support/OpenEditFX` (macOS).
- Manuais e guia de instalação reescritos (PT/EN/ES).

### Removido
- `node/license.js`, `client/js/license.js` e os textos `lic.*` dos idiomas.
- Pasta `installers/` dentro da extensão (substituída pelos instaladores da raiz).
- Tutoriais de instalação antigos (cópia manual para `CEP/extensions` + `Keys.reg`).
