/**
 * SPACE-Конструктор: НОВЫЙ сервер с MOCK данными
 * Показывает ВСЮ новую функциональность БЕЗ PostgreSQL
 */

import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

// Mock данные
const mockUsers = [
  { id: 1, email: 'admin@test.ru', role: 'админ', password: 'admin123' },
  { id: 2, email: 'manager@test.ru', role: 'руководитель', organization_id: 1 },
  { id: 3, email: 'accountant@test.ru', role: 'бухгалтер', organization_id: 1 }
];

const mockBlocks = [
  { id: 1, number: '1.1', title: 'Общие положения', text: 'Организация ведёт бухгалтерский учёт...', status: 'утверждён', industry: 'все', account_type: 'все' },
  { id: 2, number: '2.1', title: 'Основные средства', text: 'Амортизация начисляется линейным методом...', status: 'утверждён', industry: 'образование', account_type: 'все' },
  { id: 3, number: '3.1', title: 'МПЗ', text: 'Материалы учитываются по фактической себестоимости...', status: 'утверждён', industry: 'все', account_type: 'бюджет' },
  { id: 4, number: '4.1', title: 'Зарплата', text: 'Расчёты с персоналом ведутся в соответствии...', status: 'черновик', industry: 'все', account_type: 'все' },
  { id: 5, number: '5.1', title: 'Финансовые результаты', text: 'Доходы и расходы признаются по методу начисления...', status: 'утверждён', industry: 'все', account_type: 'автономное' }
];

const mockPolicies = [
  { id: 1, organization_id: 1, created_by_user_id: 3, status: 'создана', created_at: '2025-10-15T10:00:00Z', blocks: [1, 2, 3] },
  { id: 2, organization_id: 1, created_by_user_id: 3, status: 'утверждена', created_at: '2025-10-10T14:30:00Z', approved_at: '2025-10-12T09:00:00Z', blocks: [1, 2, 5] }
];

const mockOrgs = [
  { id: 1, name: 'ГБОУ Школа №1', inn: '7701234567', kpp: '770101001', industry: 'образование', account_type: 'бюджет' }
];

// 🔐 Авторизация
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = mockUsers.find(u => u.email === email);
  
  if (!user) {
    return res.status(401).json({ success: false, error: 'Неверный email или пароль' });
  }

  res.json({ 
    success: true, 
    token: 'mock-jwt-token-' + user.id,
    user: { id: user.id, email: user.email, role: user.role }
  });
});

app.post('/api/auth/register', (req, res) => {
  const { email, password, role } = req.body;
  const newUser = { id: mockUsers.length + 1, email, role: role || 'бухгалтер' };
  mockUsers.push(newUser);
  
  res.json({ 
    success: true, 
    user: newUser,
    token: 'mock-jwt-token-' + newUser.id
  });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ 
    success: true, 
    user: mockUsers[0],
    organization: mockOrgs[0]
  });
});

// 👨‍💼 Админ-панель
app.get('/api/admin/blocks', (req, res) => {
  const { status, page = 1, limit = 50 } = req.query;
  let blocks = mockBlocks;
  
  if (status) {
    blocks = blocks.filter(b => b.status === status);
  }
  
  res.json({
    success: true,
    blocks,
    pagination: { page: Number(page), limit: Number(limit), total: blocks.length, pages: 1 }
  });
});

app.get('/api/admin/blocks/:id', (req, res) => {
  const block = mockBlocks.find(b => b.id === Number(req.params.id));
  if (!block) return res.status(404).json({ success: false, error: 'Блок не найден' });
  res.json({ success: true, block });
});

app.post('/api/admin/blocks', (req, res) => {
  const newBlock = { id: mockBlocks.length + 1, ...req.body, status: 'черновик', version: 1 };
  mockBlocks.push(newBlock);
  res.json({ success: true, block: newBlock });
});

app.put('/api/admin/blocks/:id', (req, res) => {
  const idx = mockBlocks.findIndex(b => b.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ success: false, error: 'Блок не найден' });
  
  mockBlocks[idx] = { ...mockBlocks[idx], ...req.body };
  res.json({ success: true, block: mockBlocks[idx] });
});

app.post('/api/admin/blocks/:id/approve', (req, res) => {
  const block = mockBlocks.find(b => b.id === Number(req.params.id));
  if (!block) return res.status(404).json({ success: false, error: 'Блок не найден' });
  
  block.status = 'утверждён';
  res.json({ success: true, block });
});

app.post('/api/admin/blocks/:id/archive', (req, res) => {
  const block = mockBlocks.find(b => b.id === Number(req.params.id));
  if (!block) return res.status(404).json({ success: false, error: 'Блок не найден' });
  
  block.status = 'архивирован';
  res.json({ success: true, block });
});

app.get('/api/admin/audit', (req, res) => {
  res.json({ 
    success: true, 
    logs: [
      { id: 1, user_id: 1, action: 'создал блок', entity_type: 'block', entity_id: 5, timestamp: '2025-10-17T01:00:00Z', user_email: 'admin@test.ru' },
      { id: 2, user_id: 3, action: 'создал политику', entity_type: 'policy', entity_id: 1, timestamp: '2025-10-15T10:00:00Z', user_email: 'accountant@test.ru' },
      { id: 3, user_id: 2, action: 'утвердил политику', entity_type: 'policy', entity_id: 2, timestamp: '2025-10-12T09:00:00Z', user_email: 'manager@test.ru' }
    ]
  });
});

// 🔍 Поиск блоков
app.get('/api/blocks/search', (req, res) => {
  const { q, industry, account_type } = req.query;
  let blocks = mockBlocks.filter(b => b.status === 'утверждён');
  
  if (q) {
    blocks = blocks.filter(b => 
      b.title.toLowerCase().includes(String(q).toLowerCase()) || 
      b.text.toLowerCase().includes(String(q).toLowerCase())
    );
  }
  
  if (industry) {
    blocks = blocks.filter(b => b.industry === industry || b.industry === 'все');
  }
  
  if (account_type) {
    blocks = blocks.filter(b => b.account_type === account_type || b.account_type === 'все');
  }
  
  res.json({ success: true, blocks, count: blocks.length });
});

app.get('/api/blocks/:id', (req, res) => {
  const block = mockBlocks.find(b => b.id === Number(req.params.id) && b.status === 'утверждён');
  if (!block) return res.status(404).json({ success: false, error: 'Блок не найден' });
  res.json({ success: true, block });
});

// 📄 Учётные политики
app.post('/api/policies/auto-select', (req, res) => {
  const blocks = mockBlocks.filter(b => 
    b.status === 'утверждён' && 
    (b.industry === 'образование' || b.industry === 'все') &&
    (b.account_type === 'бюджет' || b.account_type === 'все')
  );
  
  res.json({ success: true, blocks, count: blocks.length });
});

app.post('/api/policies/create', (req, res) => {
  const { block_ids } = req.body;
  const newPolicy = {
    id: mockPolicies.length + 1,
    organization_id: 1,
    created_by_user_id: 3,
    status: 'создана',
    created_at: new Date().toISOString(),
    blocks: block_ids
  };
  
  mockPolicies.push(newPolicy);
  res.json({ 
    success: true, 
    policy: newPolicy,
    download_url: `/api/policies/${newPolicy.id}/download`
  });
});

app.get('/api/policies', (req, res) => {
  res.json({ 
    success: true, 
    policies: mockPolicies.map(p => ({
      ...p,
      organization_name: mockOrgs[0].name,
      created_by_email: mockUsers[2].email
    }))
  });
});

app.get('/api/policies/:id', (req, res) => {
  const policy = mockPolicies.find(p => p.id === Number(req.params.id));
  if (!policy) return res.status(404).json({ success: false, error: 'Политика не найдена' });
  
  const blocks = mockBlocks.filter(b => policy.blocks.includes(b.id));
  
  res.json({
    success: true,
    policy: {
      ...policy,
      organization_name: mockOrgs[0].name,
      inn: mockOrgs[0].inn,
      kpp: mockOrgs[0].kpp,
      blocks
    }
  });
});

app.post('/api/policies/:id/approve', (req, res) => {
  const policy = mockPolicies.find(p => p.id === Number(req.params.id));
  if (!policy) return res.status(404).json({ success: false, error: 'Политика не найдена' });
  
  policy.status = 'утверждена';
  policy.approved_at = new Date().toISOString();
  
  res.json({ success: true, message: 'Учётная политика утверждена', policy });
});

app.get('/api/policies/:id/download', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Генерация Word документа (демо версия)',
    policy_id: req.params.id 
  });
});

// 🔌 Интеграция 1С
app.get('/api/1c/policies/export', (req, res) => {
  const approvedPolicies = mockPolicies.filter(p => p.status === 'утверждена');
  
  res.json({
    success: true,
    format: '1C_JSON_v1',
    timestamp: new Date().toISOString(),
    policies: approvedPolicies.map(p => ({
      policy_id: p.id,
      organization: mockOrgs[0],
      created_at: p.created_at,
      approved_at: p.approved_at,
      blocks: mockBlocks.filter(b => p.blocks.includes(b.id))
    }))
  });
});

app.post('/api/1c/sync-status', (req, res) => {
  const { policy_id, status_1c } = req.body;
  res.json({ success: true, message: 'Статус синхронизации обновлён', policy_id, status_1c });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    version: 'НОВАЯ с MOCK данными',
    timestamp: new Date().toISOString(),
    endpoints: 22
  });
});

// Статические страницы
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, '..', 'index.html'));
});

app.get('/demo', (req, res) => {
  res.sendFile(join(__dirname, '..', 'mvp-new.html'));
});

app.get('/old', (req, res) => {
  res.sendFile(join(__dirname, '..', 'mvp.html'));
});

app.get('/presentation', (req, res) => {
  res.sendFile(join(__dirname, '..', 'presentation.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🏗️  SPACE-Конструктор: НОВАЯ ВЕРСИЯ (MOCK DATA)          ║
║                                                              ║
║   Команда SPACE: Захар Кондратьев, Никита Мусиенко          ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝

✅ НОВЫЙ сервер запущен на http://0.0.0.0:${PORT}
✅ Работает БЕЗ PostgreSQL (используются mock данные)
✅ ВСЯ новая функциональность доступна!

📋 Страницы:
   • Главная:        http://0.0.0.0:${PORT}/
   • Презентация:    http://0.0.0.0:${PORT}/presentation
   • Health:         http://0.0.0.0:${PORT}/api/health

🔐 Авторизация (3 endpoints):
   • POST /api/auth/login        - Вход (admin@test.ru / admin123)
   • POST /api/auth/register     - Регистрация
   • GET  /api/auth/me          - Текущий пользователь

👨‍💼 Админ-панель (6 endpoints):
   • GET  /api/admin/blocks             - Список блоков
   • GET  /api/admin/blocks/:id         - Блок по ID
   • POST /api/admin/blocks             - Создать блок
   • PUT  /api/admin/blocks/:id         - Обновить блок
   • POST /api/admin/blocks/:id/approve - Утвердить блок
   • GET  /api/admin/audit              - Журнал аудита

🔍 Поиск блоков (2 endpoints):
   • GET /api/blocks/search?q=амортизация&industry=образование
   • GET /api/blocks/:id

📄 Учётные политики (6 endpoints):
   • POST /api/policies/auto-select   - Автоподбор блоков
   • POST /api/policies/create        - Создать политику
   • GET  /api/policies               - Список политик
   • GET  /api/policies/:id          - Детали политики
   • POST /api/policies/:id/approve  - Утвердить
   • GET  /api/policies/:id/download - Скачать Word

🔌 Интеграция 1С (2 endpoints):
   • GET  /api/1c/policies/export
   • POST /api/1c/sync-status

🎯 Всего 22 рабочих API endpoint!
  `);
});
