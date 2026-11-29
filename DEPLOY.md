# Operação do ECOTUCA

## Entrega de versões

O repositório é `DepressionArtemisia/ECOTUCA`. O domínio oficial é `https://ecotuca.com.br`. O endereço de homologação é `https://srv2201668.hstgr.cloud`. Confira a revisão atual em `/api/health`.

1. Atualize `main` local com `git fetch origin`. Preserve alterações em andamento e crie uma branch a partir de `origin/main`.
2. Faça commits por assunto, rode `npm ci`, `npm run lint` e `npm run build`, e abra um pull request.
3. Confirme a execução de **Validar** antes de integrar. A entrada em `main` dispara a publicação na VPS.
4. Verifique o job **Publicar na VPS** e compare o campo `release` de `/api/health` com o SHA da execução. Teste a tela afetada.
5. Para repetir a publicação da `main` atual, use `gh workflow run deploy.yml --ref main --repo DepressionArtemisia/ECOTUCA` e acompanhe com `gh run watch`.

O workflow usa o ambiente GitHub `vps`, limitado à branch `main`. A chave está no secret `ECOTUCA_DEPLOY_SSH_KEY`. As variáveis `ECOTUCA_DEPLOY_HOST` e `ECOTUCA_DEPLOY_KNOWN_HOST` fixam o destino e a identidade SSH. A conta SSH da automação aceita apenas o comando de release. Revisões que ficaram para trás enquanto eram validadas são ignoradas. O servidor confere o arquivo recebido, monta uma imagem Next.js por commit, testa o próximo slot e só troca o tráfego quando o candidato responde. O deploy Git automático da Vercel está desativado para este repositório. O domínio anterior é independente da VPS.

Para o Treyar e outras IAs, o acesso normal é pelo Git e pelo GitHub Actions. O agente precisa de autorização no repositório para enviar mudanças ou disparar o workflow. Use `gh auth status` sem exibir tokens. Os arquivos e a operação diária dispensam acesso root.

## Operação da VPS

- Base da aplicação em `/opt/ecotuca`. Caddy recebe HTTPS e encaminha o tráfego ao slot ativo. O backend Supabase usa PostgreSQL 17, Auth, PostgREST e Storage. O gateway e os slots escutam apenas em loopback.
- Configuração administrativa fora do Git em `/opt/ecotuca/host.env`, `/opt/ecotuca/app-runtime.env` e `/opt/ecotuca/supabase/.env`. O acesso de operador nesta máquina usa a identidade SSH `~/.ssh/ecotuca_vps_admin_ed25519`. O SSH de root exige chave. Provisione uma chave para cada novo operador. Para Studio, abra o túnel `ssh -i ~/.ssh/ecotuca_vps_admin_ed25519 -N -L 8100:127.0.0.1:8100 root@187.77.40.205` e use `http://127.0.0.1:8100` com as credenciais do ambiente. O console do hPanel é o caminho de recuperação para perda de acesso por chave.
- Como operador autorizado na VPS, leia `/opt/ecotuca/current`, `/opt/ecotuca/previous` e `/opt/ecotuca/releases.log` para identificar os slots. `sudo /usr/local/sbin/ecotuca-release rollback` volta ao slot anterior disponível e testa a revisão pública. A reversão da aplicação não desfaz migrações de banco.
- O PostgreSQL/Storage segue o [roteiro de homologação](docs/production-platform/VPS_SUPABASE_REHEARSAL.md). O upstream Docker está fixado em `0ee83da5e5c5c406747ffc35d293c81c144ba61f` no bootstrap. Atualizações do stack e SQL seguem operação própria, com backup e verificação. O deploy da interface não executa migrações. Instalação ou atualização dos executáveis de operação em `/usr/local/sbin` e das units systemd é tarefa do operador na VPS.
- Backups locais em `/opt/ecotuca/backups`, com dump PostgreSQL, arquivo Storage, checksums e retenção de 14 dias. O timer `ecotuca-backup.timer` roda diariamente às 03h30 de Brasília. O dump foi restaurado em uma base descartável com o papel `supabase_admin`, que preserva os donos dos objetos. Para dados reais, configure cópia cifrada fora da VPS e valide a restauração dos arquivos e segredos em ambiente isolado.

## Domínio, contas e e-mail

A URL temporária redireciona para `https://ecotuca.com.br`. O modo aplicado exige sessão e perfil aprovado. O registro público direto do Auth permanece bloqueado. O formulário de candidatura tem seu próprio estado e depende de `ENABLE_SUPABASE_SIGNUP_WRITES=true` e `SUPABASE_SERVICE_ROLE_KEY` no ambiente privado do aplicativo.

Com o domínio comprado, aponte o registro A para `187.77.40.205`. Atualize a configuração do Caddy, a URL pública e as URLs do Supabase Auth para o endereço definitivo. Recrie os serviços afetados e reconstrua o Next.js, pois as URLs públicas entram no build. Configure SMTP com remetente autorizado e confirme recuperação por `/nova-senha` antes da abertura de inscrições. Revise os termos e a proteção contra uso abusivo do formulário antes de ativar suas escritas.

Crie as contas operacionais no Supabase via acesso administrativo por túnel SSH. Vincule cada UUID de Auth ao seu perfil em `public.profiles` com o papel e status aprovados. Não integre contas de demonstração à base da VPS.

O endereço previsto para atendimento é `contato@ecotuca.com.br`. Após provisionar a caixa, confirme recebimento e envio. Configure os dados SMTP do Auth e o endereço público `ECOTUCA_CONTACT_EMAIL` no runtime. Só depois de validar recuperação pela caixa postal e troca de senha, configure `ECOTUCA_PASSWORD_EMAIL_ENABLED=true` e recrie o slot do aplicativo pelo fluxo de release. As variáveis ficam fora do repositório e seus valores não devem aparecer em logs. A aprovação de uma candidatura e o provisionamento de uma conta são etapas separadas.

Referências oficiais do [Supabase autogerenciado](https://supabase.com/docs/guides/self-hosting/docker), do [HTTPS automático do Caddy](https://caddyserver.com/docs/automatic-https) e dos [ambientes do GitHub Actions](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).

## Configurar ecotuca.com.br

1. Na zona DNS da Hostinger, aponte o registro A de `@` para `187.77.40.205`. Mantenha `www` como CNAME de `ecotuca.com.br`. Preserve os registros de e-mail e os demais serviços. Confira a resolução dos dois nomes antes de trocar o Caddy.
2. Na VPS, copie a versão de `deploy/switch-domain.sh` revisada para a operação e rode `bash switch-domain.sh ecotuca.com.br` como root. O script valida DNS e HTTPS, guarda backups, atualiza Caddy e Supabase e registra o novo host depois das verificações. A API do Supabase no endereço de homologação continua disponível durante a transição.
3. Publique um novo commit na `main` para reconstruir o app com o domínio. O build usa `host.env` para as URLs públicas do site e do backend. Se o mesmo SHA já estiver ativo, o deploy comum pula o rebuild. Nesse caso, publique um novo commit via PR ou faça o rebuild operacional previsto em `deploy/release.sh`.
4. Valide `https://ecotuca.com.br/api/health`, home, login, Auth, `robots.txt`, `sitemap.xml`, URLs canônicas e redirecionamento do `www`. O domínio oficial permite indexação pública. Rotas internas, de entrada, formulários e propostas individuais em validação têm metadados próprios de exclusão.
5. Para acompanhar a indexação, verifique a propriedade com a conta responsável e envie `https://ecotuca.com.br/sitemap.xml` no Google Search Console.

O contêiner `GTM-MHMWKVTK` carrega nas páginas institucionais do domínio oficial após a pessoa permitir analytics no rodapé. Para validar a medição, aceite em uma sessão de teste, confirme o carregamento do contêiner e confira o evento no GA4 em Tempo real ou DebugView. Mantenha as tags do contêiner sem coleta de campos de inscrição, dados de conta ou propriedades de publicidade.
