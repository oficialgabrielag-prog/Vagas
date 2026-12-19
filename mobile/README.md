# CuneneVagas Android

Aplicação nativa Android construída com Expo, React Native e TypeScript. O site continua dedicado à consulta de vagas e informação; as operações avançadas ficam na aplicação.

## Configuração

```bash
cd mobile
npm install
cp .env.example .env
```

Preenche as variáveis públicas do Supabase e do Cloudinary no ficheiro `.env`. Usa apenas a chave publishable/anon do Supabase no cliente. Nunca colocar `service_role` ou chaves secretas na aplicação.

O upload de fotografias e currículos é feito directamente para o Cloudinary, usando o cloud `jbj12sj2` e o preset público `vagas_emprego_marketplace` já utilizado pelo website. O Supabase guarda apenas os URLs e metadados associados ao perfil, às publicações e aos produtos. Os ficheiros são organizados em `cunenevagas/avatars`, `cunenevagas/community`, `cunenevagas/marketplace` e `cunenevagas/cv`.

## Desenvolvimento

```bash
npx expo start
```

## Android

O perfil EAS `preview` está configurado para APK e `production` para Android App Bundle. Nenhuma compilação é iniciada automaticamente.

## Integração

A aplicação usa o projecto Supabase existente e as tabelas reais `profiles`, `candidates`, `companies`, `jobs`, `applications`, `saved_jobs`, `marketplace`, `recruitment_exams`, `recruitment_exam_questions`, `recruitment_exam_attempts`, `community_posts` e `notifications`. Não são criadas tabelas nem executadas migrações por esta aplicação.
