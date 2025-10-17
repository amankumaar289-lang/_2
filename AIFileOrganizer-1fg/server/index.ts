/**
 * ============================================================================
 * SPACE-Конструктор: Main Server File
 * ============================================================================
 * Express сервер с PostgreSQL и полным API
 * ============================================================================
 */

import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initDatabase, closeDatabase } from './db.js';

// Import routes
import authRoutes from './routes_auth.js';
import adminRoutes from './routes_admin.js';
import blocksRoutes from './routes_blocks.js';
import policiesRoutes from './routes_policies.js';
import route1c from './routes_1c.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 5000;

// Middleware
app.use(express.json());

// Health check (must be before auth routes)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Static pages
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, '..', 'mvp.html'));
});

app.get('/presentation', (req, res) => {
  res.sendFile(join(__dirname, '..', 'presentation.html'));
});

// API Routes
app.use(authRoutes);
app.use(adminRoutes);
app.use(blocksRoutes);
app.use(policiesRoutes);
app.use(route1c);

// Start server
app.listen(PORT, '0.0.0.0', async () => {
  // Initialize database
  const dbReady = await initDatabase();
  
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🏗️  SPACE-Конструктор: Цифровая Учётная Политика         ║
║                                                              ║
║   Команда SPACE: Захар Кондратьев, Никита Мусиенко          ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝

✅ Сервер запущен на http://0.0.0.0:${PORT}
${dbReady ? '✅ PostgreSQL подключена' : '❌ PostgreSQL не подключена (проверьте DATABASE_URL)'}

📋 Доступные страницы:
   • Главная страница (MVP):    http://0.0.0.0:${PORT}/
   • Презентация:               http://0.0.0.0:${PORT}/presentation

🔐 Авторизация:
   • POST   /api/auth/login
   • POST   /api/auth/register
   • GET    /api/auth/me

👨‍💼 Админ-панель:
   • GET    /api/admin/blocks
   • POST   /api/admin/blocks
   • PUT    /api/admin/blocks/:id
   • POST   /api/admin/blocks/:id/approve
   • POST   /api/admin/import-sup
   • GET    /api/admin/audit

🔍 Поиск блоков:
   • GET    /api/blocks/search
   • GET    /api/blocks/:id

📄 Учётные политики:
   • POST   /api/policies/auto-select
   • POST   /api/policies/create
   • GET    /api/policies
   • GET    /api/policies/:id
   • POST   /api/policies/:id/approve
   • GET    /api/policies/:id/download

🔌 Интеграция 1С:
   • GET    /api/1c/policies/export
   • POST   /api/1c/sync-status

🎯 Готово к демонстрации жюри!
  `);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Завершение работы сервера...');
  await closeDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Завершение работы сервера...');
  await closeDatabase();
  process.exit(0);
});
