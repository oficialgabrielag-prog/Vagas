# CuneneVagas Android

> **Expo SDK 59 beta** — esta branch está em migração e validação. O SDK 59 ainda é beta; não tratar o APK como versão de produção até concluir os testes Android.

Aplicação nativa Android construída com Expo, React Native e TypeScript. O site continua dedicado à consulta de vagas e informação; as operações avançadas ficam na aplicação.

## Requisitos

- Node.js `>=22.13.0` (requisito do Expo SDK 59).
- Expo SDK `~59.0.5`, React Native `0.89.1` e React `19.3.0`.

## Configuração

```bash
cd mobile
npm install
npx expo install --check
npx expo-doctor
npm run typecheck
cp .env.example .env
```

Preenche as variáveis públicas do Supabase e do Cloudinary no ficheiro `.env`. Usa apenas a chave publishable/anon do Supabase no cliente. Nunca colocar `service_role` ou chaves secretas na aplicação.

O upload de fotografias e currículos é feito directamente para o Cloudinary, usando o cloud `jbj12sj2` e o preset público `vagas_emprego_marketplace` já utilizado pelo website. O Supabase guarda apenas os URLs e metadados associados ao perfil, às publicações e aos produtos. Os ficheiros são organizados em `cunenevagas/avatars`, `cunenevagas/community`, `cunenevagas/marketplace`, `cunenevagas/company`, `cunenevagas/payments` e `cunenevagas/cv`.

## Desenvolvimento

```bash
npx expo start
```

## Android

O perfil EAS `preview` está configurado para APK e `production` para Android App Bundle. Para esta migração, validar primeiro com `npx expo install --check`, `npx expo-doctor` e `npm run typecheck`. A compilação APK só deve ser iniciada depois de resolver todos os avisos e executar testes funcionais no Android. Nenhuma compilação é iniciada automaticamente.

## Integração

A aplicação usa o projecto Supabase existente e os dados reais de perfis, empresas, vagas, candidaturas, vagas guardadas, Marketplace, exames, comunidade, comentários, gostos, avaliações de empresas, preferências e notificações. As rotas incluem detalhe de vaga e empresa, avaliações, candidaturas, exames, perfil profissional e empresarial, Marketplace, pedidos de planos, notificações e definições. Os pedidos de pagamento continuam sujeitos a validação manual; a app não activa planos automaticamente. Não são criadas tabelas nem executadas migrações por esta aplicação.


## Fluxos adicionais Android

A versão Android também inclui:
- Gestão do perfil empresarial, logótipo, capa e contactos.
- Detalhe público da empresa e avaliações com validação de propriedade.
- Gestão de exames ligados a vagas, com escolha múltipla, verdadeiro/falso e resposta escrita.
- Revisão manual das respostas escritas e publicação do resultado final.
- Gostos e comentários da comunidade, links externos clicáveis e histórico de vagas guardadas.
- Detalhe do produto, contacto do vendedor e pedidos de planos com comprovativo para validação manual.
- Preferências de conta, privacidade e modo candidato/empresa.

A migration `supabase/migrations/202612190001_fix_exam_review_notifications.sql` alinha a função de revisão de exames com o schema actual de notificações. Foi aplicada no projecto Supabase ligado e guardada no repositório para versionamento.

## Limites de integração conhecidos

A preferência de notificações push pode ser guardada, mas o projecto Supabase actual não tem uma tabela de registo de tokens/dispositivos nem um serviço de entrega push configurado. Por isso, a app não declara que envia notificações push automáticas. Os pedidos de planos do Marketplace continuam sujeitos à confirmação manual do pagamento. O upload Cloudinary está implementado no cliente, mas precisa de validação funcional na app compilada com o preset configurado.
