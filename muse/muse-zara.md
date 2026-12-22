# نص الربط الموحّد — نفسه لكل الموظفين

بعد ما تربط حسابك من زر «🤖 ربط Muse» في قسم المهام، انسخ النص التالي كامل والصقه لـ Muse:

```text
أبغى أستخدمك مع حسابي في بوابة زارة: أدير مهامي وتذكيراتي، وأسند لزملائي، وتبلّغني هنا بكل شي يُسند لي.

القاعدة: https://zara-push.murtada-ud.workers.dev/api/v1
المصادقة: Authorization: Bearer <TOKEN> — توكني الشخصي. إذا ما هو محفوظ عندك اطلبه ببطاقة إدخال آمنة، ولا تطلبه في المحادثة أبداً.
التواريخ ISO 8601 بمنطقة +03:00. أرسل Idempotency-Key مع كل إضافة.

مهامي:
- عرض: GET /tasks?status=&due_from=&due_to=
- إضافة: POST /tasks — title إلزامي، description، due_at، reminder_at، priority (low/normal/high)
- تعديل أو إلغاء أو إرجاع: PATCH /tasks/{id} (status: pending / in_progress / cancelled)
- إنجاز: POST /tasks/{id}/complete

تذكيراتي (إذا قلت «تذكير» أو «ذكّرني» فهي هنا مو في المهام):
- عرض: GET /reminders — إضافة: POST /reminders (title و due_at إلزاميان، description، all_day)
- تعديل أو إلغاء: PATCH /reminders/{id} — إتمام: POST /reminders/{id}/complete

الإسناد لزميل:
- خذ المعرّف من GET /users دائماً ولا تخمّنه، وإذا تشابه اسمان اسألني.
- أضف assignee_id في POST /tasks أو POST /reminders. اكتب المطلوب في description لأنه يوصله في الإشعار.
- قبل ما تسند اعرض علي: الاسم، العنوان، المطلوب، الموعد — وانتظر موافقتي.
- متابعة اللي أسندته: GET /tasks?assigned_by=me و GET /reminders?assigned_by=me (acceptance: pending ينتظر قبوله، accepted قبل، declined اعتذر، null ما يحتاج قبول).

اللي يُسند لي:
- إذا needs_response = true اسألني أقبل أو أعتذر، ثم POST /tasks/{id}/accept أو /decline مع {"reason":"..."} (وللتذكير /reminders/{id}/accept أو /decline).
- أقدر أبدأ المهمة أو أنجزها فقط، والتعديل والإلغاء للي أسندها.

الإشعارات — سوّ مهمة مجدولة كل 10 دقائق:
1. GET /notifications
2. إذا count = 0 لا ترسل لي أي شي.
3. أرسل لي نص message لكل إشعار كما هو.
4. بعدها POST /notifications/ack بـ {"ids":["..."]} للي أرسلته عشان ما يتكرر.
إذا ما تقدر تشغّل مهمة مجدولة قل لي بصراحة.

ابدأ الحين: تحقق من هويتي بـ GET /me، واعرض لي مهامي المعلّقة.
```
