/* Espaço Aracati — Exemplo de configuração do Firebase (v3.2.0)
   Este arquivo é apenas um modelo com valores fictícios.

   O arquivo real `assets/js/firebase-config.js` será criado depois, quando o
   projeto Firebase de produção do coletivo existir. Ele NÃO vai para o cache
   inicial do service worker (`sw.js`).

   Sem `assets/js/firebase-config.js`, o adaptador `cloud-sync.js` fica
   dormente e o app continua funcionando 100% local e offline, exatamente
   como antes, sem erros no console.

   Para ativar depois, copie este arquivo para `assets/js/firebase-config.js`
   e substitua os valores abaixo pelas chaves do aplicativo Web do seu projeto
   Firebase (essas chaves são públicas do cliente; a segurança fica nas regras
   do Firestore/Storage e no login da conta do coletivo). */
window.FIREBASE_CONFIG = {
  apiKey: 'SUA_API_KEY',
  authDomain: 'SEU_PROJETO.firebaseapp.com',
  projectId: 'SEU_PROJETO',
  storageBucket: 'SEU_PROJETO.firebasestorage.app',
  messagingSenderId: 'SEU_MESSAGING_SENDER_ID',
  appId: 'SEU_APP_ID'
};
