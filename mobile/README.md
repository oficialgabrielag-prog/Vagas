# CuneneVagas Android

Aplicação nativa Android construída com Expo, React Native e TypeScript. O site continua dedicado à consulta de vagas e informação; as operações avançadas ficam na aplicação.

## Configuração

```bash
cd mobile
npm install
cp .env.example .env
```

Preenche as variáveis públicas do Supabase no ficheiro `.env`. Usa apenas a chave publishable/anon no cliente. Nunca colocar `service_role` ou chaves secretas na aplicação.

## Desenvolvimento

```bash
npx expo start
```

## Android

O perfil EAS `preview` está configurado para APK e `production` para Android App Bundle. Nenhuma compilação é iniciada automaticamente.

## Integração

A aplicação usa o projecto Supabase existente e as tabelas reais `profiles`, `candidates`, `companies`, `jobs`, `applications`, `saved_jobs`, `marketplace`, `recruitment_exams`, `recruitment_exam_questions`, `recruitment_exam_attempts`, `community_posts` e `notifications`. Não são criadas tabelas nem executadas migrações por esta aplicação.
