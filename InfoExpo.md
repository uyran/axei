# Procedimento para publicar uma prévia Expo

Use este roteiro depois que a implementação estiver concluída e testada localmente. Ele orienta uma IA a preparar e publicar uma prévia sem presumir como o projeto está configurado.

## Instruções para a IA

### 1. Inspecione o projeto antes de agir

- Leia as instruções do repositório e confira `git status` e a branch atual.
- Identifique o gerenciador de pacotes pelos arquivos de lock. Use o gerenciador já adotado pelo projeto.
- Confira a versão do `expo` em `package.json` e consulte a documentação oficial correspondente a esse SDK antes de executar comandos ou alterar configurações Expo.
- Examine a configuração do app (`app.json` ou `app.config.*`), `eas.json` e os workflows existentes em `.github/workflows/`.
- Determine se EAS Update já está configurado: URL do projeto, política de runtime, canais/perfis e plataformas. Não reconfigure nem instale dependências sem necessidade.
- Não presuma nomes de branch, canal, ambiente EAS, plataformas ou comandos. Use os valores encontrados no projeto; peça esclarecimento se não estiverem definidos.

### 2. Preserve o trabalho e proteja credenciais

- Revise as alterações locais antes de editar ou preparar arquivos. Não descarte nem sobrescreva mudanças preexistentes.
- Nunca inclua `.env`, `.env.local`, tokens, senhas, chaves privadas ou outros segredos em commits, logs ou mensagens.
- Para GitHub Actions, verifique se o workflow espera um segredo como `EXPO_TOKEN`. Oriente o usuário a criar o token no serviço correspondente e cadastrá-lo nas configurações de secrets do repositório. Não peça que o usuário envie o valor à IA.
- Não altere variáveis de ambiente, secrets, configuração de produção ou dados remotos sem autorização.

### 3. Valide o resultado local

- Execute os testes, lint e verificação de tipos pertinentes ao projeto.
- Confira `git diff --check` e revise o diff para confirmar que somente arquivos relacionados serão enviados.
- Se a exportação local para uma plataforma falhar, investigue a causa e reporte-a. Não contorne a falha mudando escopo, removendo plataformas ou alterando configuração sem explicar e obter autorização quando necessário.
- Informe claramente os resultados e as falhas antes de pedir autorização para operações remotas.

### 4. Escolha como publicar

Verifique se já existe automação:

- **Workflow configurado:** identifique o evento que o aciona (por exemplo, push ou pull request), a branch monitorada, o ambiente EAS, o canal e as plataformas publicadas. Se o usuário autorizar Git push, explique que ele pode disparar uma publicação automática.
- **Sem workflow:** pode-se publicar manualmente com EAS CLI, usando os nomes de canal, ambiente e plataformas confirmados para o projeto. Se o usuário quiser automação, prepare um workflow do GitHub Actions conforme a seção abaixo; não crie nem publique sem solicitação ou autorização.

### 4.1 Configurar publicação automática pelo GitHub

Quando solicitado, configure uma GitHub Action para publicar EAS Update após o código finalizado e testado ser enviado à branch Git escolhida. Primeiro confirme com o usuário o evento (por exemplo, `push`), a branch Git de origem, a branch/canal EAS, o ambiente EAS, as plataformas e a mensagem da publicação. Não use esses nomes como se fossem intercambiáveis: branch Git, branch EAS, canal e ambiente são configurações diferentes.

1. Confirme que EAS Update já está configurado no projeto. Verifique a URL EAS, o runtime e a relação entre canal e branch EAS; não execute `eas update:configure` sem necessidade.
2. Crie um token de acesso Expo em [expo.dev/settings/access-tokens](https://expo.dev/settings/access-tokens).
3. Peça ao usuário que cadastre o token no repositório GitHub em **Settings → Secrets and variables → Actions → Repository secrets**, com o nome exato `EXPO_TOKEN`. Nunca peça para ele enviar o valor à IA, nem o grave em arquivo ou log.
4. Crie um workflow em `.github/workflows/` com o gatilho aprovado. Adapte instalação e cache ao gerenciador detectado no projeto. Para npm com `package-lock.json`, use `npm ci`.
5. Execute cada plataforma em um passo separado. Isso evita incluir acidentalmente uma plataforma não solicitada e deixa claro qual publicação falhou.
6. Valide o YAML, revise o diff e confira que nenhum segredo foi adicionado. Explique que o workflow só fica ativo depois que for enviado à branch monitorada e que cada push elegível poderá publicar um update.
7. Solicite autorização antes de commit/push: o primeiro push do workflow pode iniciar imediatamente a publicação remota. Após autorização, acompanhe a execução até terminar e confirme cada plataforma no Expo.

Exemplo de referência para **npm**, gatilho `push` em `main`, publicação na branch/canal `preview`, ambiente EAS `preview` e plataformas iOS/Android. A IA deve ajustar os valores depois de inspecionar o projeto e confirmar a intenção do usuário; não copie como configuração universal:

```yaml
name: Publish Expo preview

on:
  push:
    branches:
      - main

permissions:
  contents: read

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - name: Check for EXPO_TOKEN
        env:
          EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}
        run: |
          if [ -z "$EXPO_TOKEN" ]; then
            echo "Configure EXPO_TOKEN in the repository Actions secrets."
            exit 1
          fi

      - name: Check out repository
        uses: actions/checkout@v5

      - name: Set up Node.js
        uses: actions/setup-node@v6
        with:
          node-version: 24
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Publish iOS update
        env:
          CI: "1"
          EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}
        run: npx eas-cli@latest update --branch preview --environment preview --platform ios --message "Preview ${GITHUB_SHA}"

      - name: Publish Android update
        env:
          CI: "1"
          EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}
        run: npx eas-cli@latest update --branch preview --environment preview --platform android --message "Preview ${GITHUB_SHA}"
```

Se o projeto usar outro gerenciador, substitua `setup-node`/cache e a instalação pelo procedimento correspondente. A versão do Node e do EAS CLI também deve ser compatível com o projeto; consulte a documentação oficial atual.

Use um evento `push` em uma branch protegida/aprovada quando o workflow recebe `EXPO_TOKEN`. Não execute código não confiável de pull requests com esse segredo. Se o objetivo for gerar um QR/comentário por pull request, consulte o fluxo oficial do [Expo GitHub Action para previews](https://docs.expo.dev/eas-update/github-actions/), suas permissões e implicações de segurança antes de implementá-lo.

Um comando manual costuma seguir este formato, mas os valores são exemplos de espaços reservados e devem ser substituídos pelos valores reais do projeto:

```powershell
$env:CI = '1'
npx eas-cli@latest update --branch <branch-eas> --environment <ambiente-eas> --platform <ios|android> --message "<descrição>"
```

Para publicar mais de uma plataforma, execute o comando para cada uma separadamente quando necessário. Confirme a disponibilidade das opções na versão instalada do EAS CLI.

### 5. Peça autorização antes de operações remotas

Publicar no EAS envia bundles e recursos do projeto à nuvem. `git commit` e `git push` também alteram o repositório remoto; o push pode acionar workflows.

- Não faça publicação EAS, commit, push, criação de build ou publicação em loja sem autorização explícita.
- Explique antes o que será enviado, para qual projeto/branch/canal/plataforma e quais efeitos são esperados.
- Não inicie uma build nativa se o objetivo for apenas publicar uma atualização OTA.

### 6. Publique e confirme o resultado

Depois da autorização:

- Execute somente a publicação aprovada.
- Aguarde o comando ou workflow terminar. Não considere suficiente que ele apenas tenha iniciado.
- Confirme o resultado no terminal ou no GitHub Actions e verifique cada plataforma esperada.
- Registre os links das páginas de atualização do Expo e da execução do workflow, quando disponíveis.
- Oriente o usuário a abrir o QR/link da atualização correta no aplicativo compatível e confirmar o funcionamento.
- Se uma plataforma falhar e outra passar, reporte os resultados separadamente; não afirme sucesso completo.

## Limites importantes

- EAS Update publica código JavaScript e recursos compatíveis com o runtime nativo. Não cria nem instala APK/IPA e não substitui uma build já instalada.
- Alterações nativas, dependências que exijam código nativo ou runtime incompatível podem exigir uma nova build. Avalie isso antes de prometer que uma OTA será suficiente.
- A forma de abrir uma atualização depende do app instalado, do runtime e da configuração do projeto. Verifique a documentação vigente e teste o QR/link; não presuma que todo update funciona diretamente no Expo Go.
- A prévia não equivale a uma publicação em loja. Não envie para lojas sem autorização específica.

## Relato final

Ao terminar, informe de forma concisa:

1. Arquivos alterados.
2. Testes e validações executados, com resultados.
3. Se houve commit, push, publicação EAS ou build — e seus identificadores/links.
4. O que o usuário deve fazer para testar a prévia.
5. Pendências ou limitações ainda existentes.
