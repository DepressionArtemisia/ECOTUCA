# Login com Google

O botão em `/entrar` e `/login` depende de `ECOTUCA_GOOGLE_LOGIN_ENABLED=true` no runtime e do modo aplicado. A integração usa o Supabase Auth com PKCE. O retorno troca o código por uma sessão, consulta o perfil pelo UUID e aplica as mesmas regras de acesso do login por senha. O destino interno fica na sessão da aba. O cadastro direto continua bloqueado.

## Sugestão automática (One Tap)

`features/auth/google-one-tap.tsx` carrega o serviço de identidade do Google nas páginas `/`, `/entrar` e `/cadastro` para quem não entrou. Só funciona em `https://ecotuca.com.br` e quando o provedor está ativo em `/auth/v1/settings`. O token usa nonce e passa por `signInWithIdToken`. Quem ainda não tem acesso segue para `/cadastro` com nome e e-mail preenchidos, guardados apenas na aba. O navegador decide a posição e se a sugestão aparece.

## Google Cloud

1. Acesse o projeto institucional [LOGIN SITE](https://console.cloud.google.com/auth/overview?project=login-site-519315). Conclua o cadastro da aplicação, incluindo o aceite da política de dados pelo responsável pela conta.
2. No Google Auth Platform, configure a marca ECOTUCA, o contato institucional, a página inicial `https://ecotuca.com.br/`, a política `https://ecotuca.com.br/privacidade` e os termos `https://ecotuca.com.br/termos`. Use o domínio autorizado `ecotuca.com.br`. Verifique a propriedade se solicitado.
3. Use público externo em teste com a conta institucional e uma conta de avaliação autorizada. Solicite somente os escopos de identidade `openid`, `email` e `profile`.
4. Crie o cliente OAuth de tipo aplicativo da Web. Origem JavaScript `https://ecotuca.com.br`. URI de redirecionamento autorizada `https://ecotuca.com.br/auth/v1/callback`. Guarde o segredo em configuração privada na VPS.

## Supabase na VPS

Faça backup dos arquivos de configuração. No diretório `/opt/ecotuca/supabase`, acrescente as variáveis privadas de cliente ao `.env` com permissão 0600. Mantenha os destinos existentes em `ADDITIONAL_REDIRECT_URLS` e acrescente `https://ecotuca.com.br/entrar`. No bloco `services.auth.environment` do arquivo `ecotuca.override.yml`, preserve os ajustes de senha e e-mail e acrescente:

```yaml
GOTRUE_EXTERNAL_GOOGLE_ENABLED: "true"
GOTRUE_EXTERNAL_GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID}
GOTRUE_EXTERNAL_GOOGLE_SECRET: ${GOOGLE_CLIENT_SECRET}
GOTRUE_EXTERNAL_GOOGLE_REDIRECT_URI: https://ecotuca.com.br/auth/v1/callback
```

Mantenha `DISABLE_SIGNUP=true`. Recrie o Auth com os três arquivos do projeto e confirme que o serviço responde.

```bash
cd /opt/ecotuca/supabase
docker compose -p ecotuca-db -f docker-compose.yml -f docker-compose.kong.yml -f ecotuca.override.yml up -d --no-deps --wait auth
```

Confira o provedor em `/auth/v1/settings` com a chave pública. Aplique a flag do aplicativo no arquivo `/opt/ecotuca/app-runtime.env` e recrie o slot pelo processo em `DEPLOY.md`. Compare a versão ativa com o SHA de publicação. Evite imprimir credenciais no terminal e preserve o arquivo de override durante atualizações do stack.

## Aceitação

Teste o login em uma conta Google verificada correspondente a um perfil aprovado. Confira o mesmo UUID e a chegada ao painel correto. Valide cancelamento, e-mail sem cadastro, acesso restrito, retorno pelo link interno, senha tradicional e recuperação. Os aliases de teste com `+` do Gmail são endereços diferentes do e-mail principal para fins de vinculação. Use uma conta Google real com endereço correspondente. Após o ensaio, avalie a publicação para o público externo no Google Auth Platform.

Caso precise desativar a integração, retire a flag do runtime e recrie o slot. Desabilite o provedor no override e recrie o Auth com a mesma composição. A operação de login é independente da migração do curso do PR 17.

Referências [Google Auth Platform](https://developers.google.com/identity/protocols/oauth2/web-server) · [Supabase e Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Vinculação de identidades](https://supabase.com/docs/guides/auth/auth-identity-linking)
