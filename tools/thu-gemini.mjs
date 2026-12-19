// Kiểm tra khóa Gemini và tên model, chạy trên máy bạn:
//   npm run thu-gemini            gửi một câu hỏi thử tới GEMINI_MODEL
//   npm run thu-gemini -- --models   liệt kê model dùng được với generateContent
import 'dotenv/config';
const key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
if (!key) { console.error('Chưa có GEMINI_API_KEY trong file .env'); process.exit(1); }
const doc = async res => { const t = await res.text(); try { return JSON.parse(t); } catch { return t; } };
if (process.argv.includes('--models')) {
  const res = await fetch(`${base}/models?pageSize=100`, { headers: { 'x-goog-api-key': key } }); const j = await doc(res);
  if (!res.ok) { console.error(res.status, JSON.stringify(j)); process.exit(1); }
  console.log(j.models.filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace('models/', '')).join('\n'));
} else {
  const res = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Xin chào, trả lời một câu ngắn bằng tiếng Việt.' }] }] }) });
  const j = await doc(res);
  console.log('HTTP', res.status, '| model:', model);
  console.log(res.ok ? j.candidates?.[0]?.content?.parts?.map(p => p.text).join('') : JSON.stringify(j, null, 2));
}
