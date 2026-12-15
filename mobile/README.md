# CuneneVagas Mobile

Aplicação Android/iOS construída com Expo, React Native e TypeScript.

## Desenvolvimento
```bash
cd mobile
npm install
npx expo start
```

## Web preview / Vercel
```bash
npm install
npm run build:web
```
O diretório estático de saída é `dist`.

## Android
Para gerar APK/AAB, configurar EAS Build e executar:
```bash
npx eas build --platform android
```

## Integração Supabase
A aplicação está preparada para integração via variáveis públicas de ambiente Expo. Não colocar service-role keys no cliente. Antes de ligar operações de escrita, validar as tabelas, políticas RLS e fluxos atuais. Nenhuma migração ou alteração de dados é necessária para esta base visual.
