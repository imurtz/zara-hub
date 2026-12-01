# وسيط مساعد زارة (zara-voice-token)

يعطي الموظف المسجّل دخوله في البوابة رابط اتصال مؤقت بمساعد ElevenLabs الخاص بالموظفين (صوت أو كتابة).

- يتحقق من رمز دخول Firebase بنفس طريقة `cv-worker`، ومن وجود الموظف في سجل `employees`.
- يطلب من ElevenLabs رابطاً موقّعاً للمساعد `AGENT_ID`، ويرجعه للمتصفح.
- مفتاح ElevenLabs سر في Cloudflare ولا يصل للمتصفح.
- المساعد نفسه في ElevenLabs محمي: لا يقبل اتصالاً بدون رابط موقّع، ومن gzara.org فقط، بحد 300 محادثة يومياً و5 في نفس الوقت.

## التشغيل (مرة واحدة)
1. أنشئ مفتاح API من ElevenLabs: Settings ← API Keys ← Create. أعطه صلاحية **ElevenAgents (Conversational AI)** فقط.
2. انشر الوسيط من هذا المجلد:
   ```
   cd voice-token-worker
   npx wrangler deploy
   npx wrangler secret put ELEVENLABS_API_KEY
   ```
   أو من لوحة Cloudflare: Workers & Pages ← Create ← الصق `worker.js`، وسمّه `zara-voice-token`، وأضف المتغير `AGENT_ID` والسر `ELEVENLABS_API_KEY`.
3. تأكد أن الرابط صار `https://zara-voice-token.murtada-ud.workers.dev/` (هو المكتوب في `assets/zara-assistant.js`).

## قاعدة Firestore المطلوبة
المهام الوظيفية صارت في مجموعة `jobTasks`. أضف لها في Firebase Console ← Firestore ← Rules نفس قاعدة `wsTasks` عندك، مثلاً:
```
match /jobTasks/{id} {
  allow read, write: if request.auth != null;
}
```
