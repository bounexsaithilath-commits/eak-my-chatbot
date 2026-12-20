const express = require('express');
const QRCode = require('qrcode');
const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ====== ຕັ້ງຄ່າຂໍ້ມູນຮ້ານຄ້າ & ທະນາຄານລາວ (ຄົງຄ່າຕົວຢ່າງໄວ້ກ່ອນ) ======
const SHOP_INFO = {
  name: 'Eak Shop Online',
  bankName: 'ທະນາຄານການຄ້າຕ່າງປະເທດລາວ (BCEL)',
  accountName: 'ຊື່ບັນຊີຂອງທ່ານ',
  accountNo: '010-12-00-XXXXXXXX-001',
  shippingNote: 'ຈ່າຍຄ່າຂົນສົ່ງປາຍທາງເອງ',
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || ''
};

// ====== ລາຍການສິນຄ້າ ແລະ ສະຕັອກ (LAK) ======
const products = {
  A01: { name: 'ເສື້ອຢືດຄອດຕອນ (ສີດຳ)', price: 99000, stock: 20 },
  B01: { name: 'ໂສ້ງຂາສັ້ນຜ້າຮົ່ມ', price: 120000, stock: 15 },
};

const orders = [];

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ໜ້າທຳອິດກວດເຊັກສະຖານະ
app.get('/', (req, res) => {
  res.send('Chatbot server is running!');
});

// ເບິ່ງລາຍການອໍເດີ້ທັງໝົດ (JSON)
app.get('/orders', (req, res) => {
  res.json(orders);
});

// ຮັບຄຳສັ່ງ CF + ລວມລາຄາສິນຄ້າ (ບໍ່ມີຄ່າສົ່ງ)
app.post('/chat', (req, res) => {
  const user = (req.body.user || 'ລູກຄ້າ').trim();
  const message = (req.body.message || '').trim();

  const match = message.match(/(?:CF\s*)?([A-Za-z]\d{2})(?:\s*[x=×*]?\s*(\d+))?/i);
  if (!match) return res.json({ reply: 'ກະລຸນາພິມລະຫັດສິນຄ້າ ເຊັ່ນ: CF A01 2' });

  const code = match[1].toUpperCase();
  const qty = parseInt(match[2] || '1', 10);
  const product = products[code];

  if (!product) return res.json({ reply: `ບໍ່ພົບລະຫັດສິນຄ້າ ${code}` });
  if (product.stock < qty) return res.json({ reply: `ສິນຄ້າ ${code} ຄົງເຫຼືອບໍ່ພໍ (ເຫຼືອ ${product.stock} ອັນ)` });

  product.stock -= qty;
  const total = product.price * qty;
  const orderId = orders.length + 1;

  const newOrder = {
    id: orderId,
    user,
    code,
    name: product.name,
    price: product.price,
    qty,
    total,
    shippingNote: SHOP_INFO.shippingNote,
    status: 'ລໍຖ້າຊຳລະເງິນ',
    phone: '',
    address: '',
    transferRef: '',
    transferTime: '',
    slipDataUrl: '',
    autoVerified: false,
    paidAt: null,
    createdAt: new Date().toISOString()
  };
  orders.push(newOrder);

  const host = req.protocol + '://' + req.get('host');
  res.json({
    reply: `ຮັບອໍເດີ້ #${orderId} ແລ້ວ: ${code} x ${qty} ຍອດລວມ ${total.toLocaleString()} ກີບ (${SHOP_INFO.shippingNote})\nສະແກນ QR ແລະ ອັບໂຫຼດສະລິບໄດ້ທີ່: ${host}/order/${orderId}`,
    order: newOrder
  });
});

// ໜ້າສະຫຼຸບອໍເດີ້ + ສ້າງ QR ອັດຕະໂນມັດ + ອັບໂຫຼດສະລິບ + ທີ່ຢູ່ຈັດສົ່ງ
app.get('/order/:id', async (req, res) => {
  const order = orders.find(o => o.id === parseInt(req.params.id, 10));
  if (!order) return res.status(404).send('<h2>ບໍ່ພົບອໍເດີ້ນີ້</h2>');

  const qrPayload = `ORDER:#CF-${order.id}|BANK:${SHOP_INFO.bankName}|ACC:${SHOP_INFO.accountNo}|AMOUNT:${order.total} LAK`;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 240, margin: 1 });

  const isPaid = order.status.startsWith('ຊຳລະເງິນແລ້ວ');
  const badgeStyle = isPaid ? 'background:#dcfce7;color:#166534;' : 'background:#fef3c7;color:#92400e;';

  res.send(`
  <!DOCTYPE html>
  <html lang="lo">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ສະຫຼຸບອໍເດີ້ #CF-${order.id}</title>
    <style>
      body { font-family: 'Noto Sans Lao', 'Phetsarath OT', Tahoma, sans-serif; background: #f1f5f9; margin: 0; padding: 16px; color: #1e293b; }
      .card { max-width: 480px; margin: 0 auto; background: #fff; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08); overflow: hidden; }
      .header { background: #1e3a8a; color: #fff; padding: 18px; text-align: center; }
      .section { padding: 16px 20px; border-bottom: 1px solid #e2e8f0; }
      .row { display: flex; justify-content: space-between; margin: 6px 0; font-size: 14px; }
      .total-box { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 12px; margin-top: 10px; display: flex; justify-content: space-between; font-size: 18px; font-weight: bold; color: #b91c1c; }
      .qr-box { text-align: center; }
      .qr-box img { width: 220px; height: 220px; border: 1px solid #cbd5e1; border-radius: 8px; margin: 8px 0; }
      label { display: block; font-size: 13px; font-weight: bold; margin: 10px 0 4px; }
      input, textarea { width: 100%; box-sizing: border-box; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 14px; font-family: inherit; }
      button { width: 100%; background: #16a34a; color: #fff; border: none; padding: 12px; border-radius: 8px; font-size: 16px; font-weight: bold; margin-top: 14px; cursor: pointer; font-family: inherit; }
      .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; margin-top: 6px; ${badgeStyle} }
      .preview { max-width: 100%; max-height: 220px; margin-top: 8px; border-radius: 8px; display: none; border: 1px solid #cbd5e1; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="header">
        <h2 style="margin:0;">ສະຫຼຸບລາຍການສັ່ງຊື້ #CF-${order.id}</h2>
        <div style="font-size:13px; opacity:0.9;">${escapeHtml(SHOP_INFO.name)}</div>
        <div class="badge">${escapeHtml(order.status)}</div>
      </div>

      <div class="section">
        <div class="row"><strong>ສິນຄ້າ:</strong> <span>[${escapeHtml(order.code)}] ${escapeHtml(order.name)}</span></div>
        <div class="row"><span>ລາຄາຕໍ່ອັນ:</span> <span>${order.price.toLocaleString()} ກີບ</span></div>
        <div class="row"><span>ຈຳນວນ:</span> <span>${order.qty} ອັນ</span></div>
        <div class="row"><span>ຄ່າຈັດສົ່ງ:</span> <span>${escapeHtml(SHOP_INFO.shippingNote)}</span></div>
        <div class="total-box"><span>ຍອດລວມສຸດທິ:</span> <span>${order.total.toLocaleString()} ກີບ</span></div>
      </div>

      <div class="section qr-box">
        <h3 style="margin:0 0 6px; font-size:16px;">QR ສຳລັບອໍເດີ້ນີ້ (ສ້າງອັດຕະໂນມັດ)</h3>
        <img src="${qrDataUrl}" alt="QR Code">
        <div style="font-size:13px; line-height:1.6;">
          <strong>${escapeHtml(SHOP_INFO.bankName)}</strong><br>
          ຊື່ບັນຊີ: ${escapeHtml(SHOP_INFO.accountName)} | ເລກບັນຊີ: <strong>${escapeHtml(SHOP_INFO.accountNo)}</strong><br>
          <span style="color:#64748b;">* ກວດສອບຍອດ ${order.total.toLocaleString()} ກີບ ກ່ອນກົດໂອນ (${escapeHtml(SHOP_INFO.shippingNote)})</span>
        </div>
      </div>

      <div class="section" style="border-bottom:none;">
        <h3 style="margin:0 0 6px; font-size:16px;">ອັບໂຫຼດສະລິບ ແລະ ທີ່ຢູ່ຈັດສົ່ງ</h3>
        <form action="/confirm-order/${order.id}" method="POST">
          <input type="hidden" name="slipDataUrl" id="slipDataUrl" value="${escapeHtml(order.slipDataUrl)}">
          <label>ອັບໂຫຼດຮູບສະລິບໂອນເງິນ</label>
          <input type="file" id="slipFile" accept="image/*" ${order.slipDataUrl ? '' : 'required'}>
          <img id="slipPreview" class="preview" ${order.slipDataUrl ? `src="${escapeHtml(order.slipDataUrl)}" style="display:block;"` : ''} alt="ຕົວຢ່າງສະລິບ">

          <label>ເວລາທີ່ໂອນ (ເຊັ່ນ: 14:30)</label>
          <input type="text" name="transferTime" value="${escapeHtml(order.transferTime)}" placeholder="HH:MM">

          <label>ເລກອ້າງອີງ / Ref (ຖ້າມີ)</label>
          <input type="text" name="transferRef" value="${escapeHtml(order.transferRef)}" placeholder="TXN...">

          <label>ຊື່ ແລະ ນາມສະກຸນຜູ້ຮັບ</label>
          <input type="text" name="user" value="${escapeHtml(order.user)}" required>

          <label>ເບີໂທລະສັບ</label>
          <input type="text" name="phone" value="${escapeHtml(order.phone)}" placeholder="020 ..." required>

          <label>ທີ່ຢູ່ຈັດສົ່ງ (ບ້ານ / ເມືອງ / ແຂວງ / ຂົນສົ່ງ)</label>
          <textarea name="address" rows="3" placeholder="ລະບຸບ້ານ ເມືອງ ແຂວງ ແລະ ສາຂາຂົນສົ່ງ" required>${escapeHtml(order.address)}</textarea>

          <button type="submit">ສົ່ງສະລິບ ແລະ ຢືນຢັນອໍເດີ້</button>
        </form>
      </div>
    </div>

    <script>
      const fileInput = document.getElementById('slipFile');
      const preview = document.getElementById('slipPreview');
      const hiddenInput = document.getElementById('slipDataUrl');

      fileInput.addEventListener('change', () => {
        const file = fileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
          hiddenInput.value = e.target.result;
          preview.src = e.target.result;
          preview.style.display = 'block';
        };
        reader.readAsDataURL(file);
      });
    </script>
  </body>
  </html>
  `);
});

// ຮັບສະລິບ + ທີ່ຢູ່ຈັດສົ່ງ
app.post('/confirm-order/:id', (req, res) => {
  const order = orders.find(o => o.id === parseInt(req.params.id, 10));
  if (!order) return res.status(404).send('ບໍ່ພົບອໍເດີ້ນີ້');

  order.user = (req.body.user || order.user).trim();
  order.phone = (req.body.phone || '').trim();
  order.address = (req.body.address || '').trim();
  order.transferTime = (req.body.transferTime || '').trim();
  order.transferRef = (req.body.transferRef || '').trim();
  if (req.body.slipDataUrl) order.slipDataUrl = req.body.slipDataUrl;
  order.status = order.autoVerified ? 'ຊຳລະເງິນແລ້ວ (ອັດຕະໂນມັດ)' : 'ສົ່ງສະລິບແລ້ວ (ລໍຖ້າກວດສອບ)';

  res.send(`
    <div style="font-family:'Noto Sans Lao',Tahoma,sans-serif; max-width:460px; margin:40px auto; text-align:center; padding:24px; border:1px solid #e2e8f0; border-radius:12px;">
      <h2 style="color:#16a34a;">ບັນທຶກສະລິບ ແລະ ທີ່ຢູ່ສຳເລັດ!</h2>
      <p>ອໍເດີ້ <strong>#CF-${order.id}</strong> ຍອດລວມ <strong>${order.total.toLocaleString()} ກີບ</strong> (${escapeHtml(SHOP_INFO.shippingNote)})</p>
      <p style="font-size:14px; color:#334155; text-align:left; background:#f8fafc; padding:12px; border-radius:8px;">
        <strong>ຜູ້ຮັບ:</strong> ${escapeHtml(order.user)}<br>
        <strong>ເບີໂທ:</strong> ${escapeHtml(order.phone || '-')}<br>
        <strong>ທີ່ຢູ່ຈັດສົ່ງ:</strong> ${escapeHtml(order.address || '-')}
      </p>
      <p>ສະຖານະ: <strong>${escapeHtml(order.status)}</strong></p>
      <a href="/order/${order.id}" style="color:#1e3a8a;">ກັບໄປເບິ່ງໜ້າອໍເດີ້</a>
    </div>
  `);
});

// ໜ້າ Admin ເບິ່ງສະລິບ + ທີ່ຢູ່ຈັດສົ່ງ + ກົດຢືນຢັນ
app.get('/admin', (req, res) => {
  const rows = orders.map(o => `
    <tr>
      <td><strong>#CF-${o.id}</strong></td>
      <td>${escapeHtml(o.code)} x ${o.qty}<br><small>${o.total.toLocaleString()} ກີບ</small></td>
      <td style="min-width:200px;">
        <strong>${escapeHtml(o.user)}</strong><br>
        <small>ໂທ: ${escapeHtml(o.phone || '-')}</small><br>
        <small>${escapeHtml(o.address || 'ຍັງບໍ່ໄດ້ລະບຸທີ່ຢູ່')}</small>
      </td>
      <td>
        ${o.slipDataUrl ? `<a href="${escapeHtml(o.slipDataUrl)}" target="_blank"><img src="${escapeHtml(o.slipDataUrl)}" style="width:72px;height:72px;object-fit:cover;border-radius:6px;"></a>` : '-'}<br>
        <small>${escapeHtml(o.transferTime || '-')} | ${escapeHtml(o.transferRef || '-')}</small>
      </td>
      <td><strong>${escapeHtml(o.status)}</strong></td>
      <td>
        ${!o.status.startsWith('ຊຳລະເງິນແລ້ວ')
          ? `<form action="/admin/verify/${o.id}" method="POST" style="margin:0;">
               <button type="submit" style="background:#16a34a;color:#fff;border:none;padding:6px 10px;border-radius:6px;cursor:pointer;">ຢືນຢັນຍອດ</button>
             </form>`
          : '✓ ຮຽບຮ້ອຍ'}
      </td>
    </tr>
  `).join('');

  res.send(`
    <!DOCTYPE html><html lang="lo"><head><meta charset="UTF-8"><title>Admin</title>
    <style>body{font-family:'Noto Sans Lao',Tahoma,sans-serif;padding:20px;background:#f8fafc;}table{width:100%;border-collapse:collapse;background:#fff;}th,td{padding:10px;border:1px solid #e2e8f0;font-size:14px;vertical-align:top;}th{background:#1e3a8a;color:#fff;}</style></head>
    <body><h2>ກວດສອບສະລິບ ຍອດໂອນ ແລະ ທີ່ຢູ່ຈັດສົ່ງ</h2><table>
      <tr><th>ເລກທີ</th><th>ສິນຄ້າ / ຍອດ</th><th>ທີ່ຢູ່ຈັດສົ່ງ</th><th>ສະລິບ / ອ້າງອີງ</th><th>ສະຖານະ</th><th>ຈັດການ</th></tr>
      ${rows || '<tr><td colspan="6" style="text-align:center;">ຍັງບໍ່ມີອໍເດີ້</td></tr>'}
    </table></body></html>
  `);
});

// ປຸ່ມກົດຢືນຢັນຍອດໂອນໃນໜ້າ Admin
app.post('/admin/verify/:id', (req, res) => {
  const order = orders.find(o => o.id === parseInt(req.params.id, 10));
  if (order) {
    order.status = 'ຊຳລະເງິນແລ້ວ (ກວດສອບແລ້ວ)';
    order.paidAt = new Date().toISOString();
  }
  res.redirect('/admin');
});

// Webhook ກວດສອບຍອດໂອນອັດຕະໂນມັດ (ເມື່ອເຊື່ອມ API ທະນາຄານ/Gateway)
app.post('/payment-webhook', (req, res) => {
  const { secret, orderId, amount } = req.body || {};
  if (SHOP_INFO.paymentWebhookSecret && secret !== SHOP_INFO.paymentWebhookSecret) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const order = orders.find(o => o.id === parseInt(orderId, 10));
  if (!order) return res.status(404).json({ error: 'Order not found' });

  if (Number(amount) >= order.total) {
    order.autoVerified = true;
    order.status = 'ຊຳລະເງິນແລ້ວ (ອັດຕະໂນມັດ)';
    order.paidAt = new Date().toISOString();
  }
  res.json({ ok: true, orderId: order.id, status: order.status });
});

// ກຽມຮັບ Webhook ຈາກແພລດຟອມແຊັດ
app.post('/webhook', (req, res) => {
  console.log('Webhook received:', req.body);
  res.sendStatus(200);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));