# Treino na academia — PWA offline

App pessoal de treino (cargas, repetições e progressão) feito para iPhone/Safari,
sem dependências externas. Depois da primeira abertura, funciona offline.

## Publicar (GitHub Pages)

1. Crie um repositório e envie **somente os arquivos desta pasta**
   (`index.html`, `styles.css`, `app.js`, `manifest.webmanifest`, `sw.js`; os ícones vão embutidos como data URI no HTML/manifest).
2. No repositório: **Settings → Pages → Deploy from a branch** (branch principal, pasta raiz).
3. Abra a URL publicada no Safari do iPhone.

> ⚠️ Não envie o arquivo `treino-pwa-backup.json` para o repositório:
> ele contém o histórico pessoal e o GitHub Pages é público.
> O código traz só a estrutura da divisão/exercícios, sem sessões.

## Instalar no iPhone

No Safari: **Compartilhar → Adicionar à Tela de Início**.
O app ganha ícone próprio, abre em tela cheia e funciona offline.

## Dados

- Ficam salvos no aparelho (`localStorage`), sem servidor e sem sincronização.
- Na primeira abertura, importe o histórico em **Dados → Importar backup (JSON)**,
  escolhendo o arquivo `treino-pwa-backup.json` guardado no iPhone (app Arquivos).
- Exporte um backup de vez em quando em **Dados → Exportar backup (JSON)**:
  se trocar de celular ou apagar o app, é ele que traz o histórico de volta.
- Importar substitui os dados atuais do aparelho (o app pede confirmação).

## Recursos

- Registrar sessão já vem pré-preenchido com a última sessão do exercício.
- Adicionar, editar, reordenar (↑/↓) e remover exercícios por dia
  (remover apaga também as sessões daquele exercício naquele dia).
- Exercícios com o mesmo nome em dias diferentes são o mesmo exercício:
  histórico, última sessão, sugestão, recorde e parâmetros (faixa, séries,
  descanso) são compartilhados entre os dias.
- Aba **Estatísticas**: semanas do programa numeradas a partir do início
  configurável (padrão: Semana 1 em 02/11/2026), volume e treinos por semana
  do programa, totais gerais (sessões sem data contam no total, fora das
  semanas), recordes pessoais, evolução de carga, exercícios prontos para
  subir/reduzir e parados há 21+ dias.
- **Peso corporal**: card "Peso de hoje" na tela inicial, histórico editável,
  gráfico com média de 7 dias, variação em 7/30 dias, meta opcional e
  importação de histórico em **Dados → Importar pesos** (colar texto ou
  arquivo .csv/.txt, um registro por dia, com prévia antes de aplicar).
  Os pesos vão no backup exportado; backups antigos (sem pesos) importam normalmente.

## Atualizar o app

Edite os arquivos, incremente `CACHE_VERSION` em `sw.js` (ex.: `treino-pwa-v5`)
e publique de novo. Na próxima abertura com internet, o celular baixa a versão nova;
os dados salvos não são apagados.
