const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.send('Chatbot server is running!');
});

app.post('/chat', (req, res) => {
  const userMessage = (req.body?.message || '').toLowerCase();
  let replyText = 'ขอโทษครับ ผมยังไม่เข้าใจคำถามนี้ ลองพิมพ์ "เมนู" เพื่อดูคำสั่งที่ใช้ได้ครับ';

  if (userMessage.includes('สวัสดี') || userMessage.includes('hello')) {
    replyText = 'สวัสดีครับ! มีอะไรให้ผมช่วยไหมครับ?';
  } else if (userMessage.includes('เมนู')) {
    replyText = 'คำสั่งที่ใช้ได้:\n- สวัสดี\n- เวลา\n- สถานะ';
  } else if (userMessage.includes('เวลา')) {
    replyText = `ตอนนี้เวลา ${new Date().toLocaleTimeString('th-TH')} ครับ`;
  } else if (userMessage.includes('สถานะ')) {
    replyText = 'ระบบเซิร์ฟเวอร์ทำงานปกติครับ';
  }

  res.json({ reply: replyText });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});