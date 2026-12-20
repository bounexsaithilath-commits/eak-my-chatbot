const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.send('Chatbot server is running!');
});

app.post('/chat', (req, res) => {
  const userMessage = req.body?.message || '';
  res.json({ reply: `ได้รับข้อความแล้ว: ${userMessage}` });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});