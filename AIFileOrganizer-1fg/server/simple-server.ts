/**
 * Простой сервер для демонстрации SPACE-Конструктор
 */

import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createRouter } from './routes.js';
import { MemStorage } from './storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

// Инициализация хранилища
const storage = new MemStorage();
const apiRouter = createRouter(storage);
app.use(apiRouter);

// Статические страницы
app.get('/', (req, res) => {
  res.sendFile(join(__dirname, '..', 'mvp.html'));
});

app.get('/presentation', (req, res) => {
  res.sendFile(join(__dirname, '..', 'presentation.html'));
});

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'SPACE-Конструктор MVP'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🏗️  SPACE-Конструктор: Цифровая Учётная Политика         ║
║                                                              ║
║   Команда SPACE: Захар Кондратьев, Никита Мусиенко          ║
║   Хакатон: Лидеры цифровой трансформации 2025              ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝

✅ Сервер запущен на http://0.0.0.0:${PORT}

📋 Доступные страницы:
   • Главная (MVP):     http://0.0.0.0:${PORT}/
   • Презентация:       http://0.0.0.0:${PORT}/presentation
   • Health Check:      http://0.0.0.0:${PORT}/health

🔌 API Endpoints:
   • GET  /api/organizations
   • GET  /api/organizations/:id
   • POST /api/organizations
   • GET  /api/policy-sections
   • GET  /api/generated-policies
   • POST /api/generated-policies

🎯 Готово к демонстрации!
  `);
});
