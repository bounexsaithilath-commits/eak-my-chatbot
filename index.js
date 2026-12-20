
 const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// รายการสินค้าเริ่มต้น (อนาคตเปลี่ยนไปดึงจาก Google Sheets ได้)
const products = {
  A01: { name: 'เสื้อยืดสีดำ', price: 250, stock: 20 },
  A02: { name: 'เสื้อยืดสีขาว', price: 250, stock: 15 },
  B01: { name: 'กางเกงยีนส์', price: 590, stock: 10 }
};

// เก็บออเดอร์ชั่วคราวในหน่วยความจำ (ไว้ดูสรุปยอด)
const orders = [];

// จับรหัสสินค้าและจำนวน เช่น "A01", "CF A01 2", "B01=3", "a01x2"
function parseOrder(text) {
  const match = String(text || '')
    .toUpperCase()
    .match(/\b([A-Z]\d{2})(?:\s*(?:[=xX*]|\s+)\s*(\d+))?\b/);

  if (!match) return null;

  const code = match[1];
  const qty = parseInt(match[2] || '1', 10);
  return { code, qty: qty > 0 ? qty : 1 };
}

app.get('/', (req, res) => {
  res.send('Chatbot server is running!');
});

// ดูรายการออเดอร์ที่ระบบดูดมาได้ทั้งหมด
app.get('/orders', (req, res) => {
  res.json({ totalOrders: orders.length, orders });
});

// ทดสอบส่งข้อความ / จำลองการดูดคอมเมนต์
app.post('/chat', (req, res) => {
  const body = req.body || {};
  const user = body.user || 'ลูกค้าทั่วไป';
  const message = body.message || '';
  const lower = message.toLowerCase();

  const order = parseOrder(message);
  if (order) {
    const item = products[order.code];
    if (!item) {
      return res.json({
        reply: `พบรหัส ${order.code} แต่ยังไม่มีสินค้านี้ในระบบครับ`
      });
    }

    if (item.stock < order.qty) {
      return res.json({
        reply: `ขออภัยครับ ${item.name} (${order.code}) เหลือไม่พอ (คงเหลือ ${item.stock} ชิ้น)`
      });
    }

    item.stock -= order.qty;
    const total = item.price * order.qty;
    const record = {
      id: orders.length + 1,
      user,
      code: order.code,
      name: item.name,
      qty: order.qty,
      total,
      time: new Date().toISOString()
    };
    orders.push(record);

    return res.json({
      matched: true,
      reply: `รับ CF แล้วครับ คุณ${user}\nสินค้า: ${item.name} (${order.code})\nจำนวน: ${order.qty} ชิ้น\nยอดรวม: ${total} บาท\nคงเหลือ: ${item.stock} ชิ้น`,
      order: record
    });
  }

  if (lower.includes('สวัสดี') || lower.includes('hello')) {
    return res.json({ reply: 'สวัสดีครับ! พิมพ์รหัสสินค้า เช่น A01 หรือ A01 2 เพื่อ CF ได้เลยครับ' });
  }
  if (lower.includes('เมนู')) {
    return res.json({ reply: 'รหัสสินค้า: A01 (250.-), A02 (250.-), B01 (590.-)\nดูออเดอร์: GET /orders' });
  }
  if (lower.includes('เวลา')) {
    return res.json({ reply: `ตอนนี้เวลา ${new Date().toLocaleTimeString('th-TH')} ครับ` });
  }
  if (lower.includes('สถานะ')) {
    return res.json({ reply: 'ระบบเซิร์ฟเวอร์ทำงานปกติครับ' });
  }

  res.json({
    matched: false,
    reply: 'ยังไม่พบรหัสสินค้าในข้อความครับ ลองพิมพ์เช่น "CF A01 2" หรือ "เมนู"'
  });
});

// Endpoint สำหรับรับ Webhook จากแพลตฟอร์มภายนอกในอนาคต
app.post('/webhook', (req, res) => {
  const { user = 'ผู้แสดงความคิดเห็น', message = '' } = req.body || {};
  const order = parseOrder(message);

  if (!order || !products[order.code]) {
    return res.json({ received: true, matched: false });
  }

  const item = products[order.code];
  const total = item.price * order.qty;
  const record = {
    id: orders.length + 1,
    user,
    code: order.code,
    name: item.name,
    qty: order.qty,
    total,
    source: 'webhook',
    time: new Date().toISOString()
  };
  orders.push(record);

  res.json({
    received: true,
    matched: true,
    order: record
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});