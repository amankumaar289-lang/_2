# 🏗️ SPACE-Конструктор: Backend API

Полная backend-реализация системы автоматизации создания учётных политик для московских государственных организаций.

## 🎯 Архитектура

### Технологический стек
- **Backend**: Node.js + Express + TypeScript
- **Database**: PostgreSQL 14+
- **Authentication**: JWT (JSON Web Tokens)
- **Password Hashing**: bcrypt
- **File Processing**: mammoth (Word import), docx (Word export)

### Структура базы данных

**6 основных таблиц:**
1. `organizations` - Государственные организации (ИНН, КПП, отрасль)
2. `users` - Пользователи системы (админ, руководитель, бухгалтер)
3. `blocks` - Блоки учётной политики (СУП)
4. `policies` - Созданные учётные политики
5. `policy_blocks` - Связь политик с блоками (many-to-many)
6. `audit_log` - Журнал аудита всех действий

### Основные возможности

#### 🔐 Авторизация и роли
- JWT-авторизация
- 3 роли: админ, руководитель, бухгалтер
- Middleware для проверки прав доступа

#### 👨‍💼 Админ-панель
- CRUD операции с блоками
- Утверждение блоков
- Архивирование блоков
- Импорт из Word-файлов СУП
- Просмотр audit logs

#### 🔍 Поиск и подбор блоков
- Полнотекстовый поиск по русским текстам (PostgreSQL FTS)
- Фильтрация по отрасли
- Фильтрация по типу учёта
- Автоматический подбор блоков по параметрам организации

#### 📄 Создание учётных политик
- Выбор блоков вручную или автоматически
- Версионирование блоков
- Статусы: создана, утверждена
- Утверждение руководителем (с имитацией ЭП)
- Экспорт в Word (заготовка)

#### 🔌 Интеграция с 1С
- Экспорт политик в JSON для 1С
- Синхронизация статусов

## 🚀 Быстрый старт

### 1. Установка зависимостей

```bash
cd AIFileOrganizer-1fg
bun install
```

### 2. Настройка PostgreSQL

Создайте базу данных:
```sql
CREATE DATABASE space_constructor;
```

Скопируйте и настройте переменные окружения:
```bash
cp .env.example .env
```

Отредактируйте `.env`:
```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/space_constructor
JWT_SECRET=your-super-secret-key-min-32-characters
PORT=5000
```

### 3. Инициализация БД

```bash
bun run scripts/init-db.ts
```

Это создаст:
- Схему БД (6 таблиц, 15 индексов)
- Тестовые данные (5 организаций, 7 пользователей, 10 блоков)

### 4. Запуск сервера

```bash
bun run dev
```

Сервер запустится на `http://localhost:5000`

## 📋 API Endpoints

### Авторизация

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Регистрация нового пользователя |
| POST | `/api/auth/login` | Вход (получение JWT токена) |
| GET | `/api/auth/me` | Получение данных текущего пользователя |

**Пример логина:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@test.ru", "password": "admin123"}'
```

**Ответ:**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 1,
    "email": "admin@test.ru",
    "role": "админ"
  }
}
```

### Админ-панель (требуется роль: админ)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/blocks` | Список блоков с пагинацией |
| GET | `/api/admin/blocks/:id` | Получить блок по ID |
| POST | `/api/admin/blocks` | Создать новый блок |
| PUT | `/api/admin/blocks/:id` | Обновить блок |
| POST | `/api/admin/blocks/:id/approve` | Утвердить блок |
| POST | `/api/admin/blocks/:id/archive` | Архивировать блок |
| POST | `/api/admin/import-sup` | Импорт Word файла |
| GET | `/api/admin/audit` | Получить audit logs |

**Пример создания блока:**
```bash
curl -X POST http://localhost:5000/api/admin/blocks \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "number": "1.1",
    "title": "Общие положения",
    "text": "Организация ведёт учёт...",
    "section": "Раздел I",
    "subsection": "Подраздел 1.1",
    "industry": "все",
    "account_type": "все"
  }'
```

### Поиск блоков

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/blocks/search` | Поиск блоков с фильтрами |
| GET | `/api/blocks/:id` | Получить блок по ID |

**Пример поиска:**
```bash
curl "http://localhost:5000/api/blocks/search?q=амортизация&industry=образование" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Учётные политики

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/policies/auto-select` | Автоподбор блоков для организации |
| POST | `/api/policies/create` | Создать учётную политику |
| GET | `/api/policies` | Список политик организации |
| GET | `/api/policies/:id` | Получить политику с блоками |
| POST | `/api/policies/:id/approve` | Утвердить политику (руководитель) |
| GET | `/api/policies/:id/download` | Скачать Word документ |

**Пример создания политики:**
```bash
curl -X POST http://localhost:5000/api/policies/create \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"block_ids": [1, 2, 3, 5, 8]}'
```

### Интеграция с 1С

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/1c/policies/export` | Экспорт политик в JSON для 1С |
| POST | `/api/1c/sync-status` | Обновить статус синхронизации |

## 🧪 Тестовые учётные записи

После `init-db.ts` доступны:

| Email | Пароль | Роль | Организация |
|-------|--------|------|-------------|
| admin@test.ru | admin123 | Админ | - |
| manager1@test.ru | manager123 | Руководитель | Школа №1 |
| accountant1@test.ru | acc123 | Бухгалтер | Школа №1 |
| manager2@test.ru | manager123 | Руководитель | Поликлиника №5 |
| accountant2@test.ru | acc123 | Бухгалтер | Поликлиника №5 |

## 🔒 Безопасность

- JWT токены с истечением срока действия
- Хеширование паролей через bcrypt (10 rounds)
- Role-based access control (RBAC)
- Параметризованные SQL запросы (защита от SQL injection)
- Audit logging всех действий пользователей

## 📊 Мониторинг

### Health Check
```bash
curl http://localhost:5000/api/health
```

### Audit Log
```bash
curl http://localhost:5000/api/admin/audit \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

## 🛠️ Разработка

### Структура проекта
```
AIFileOrganizer-1fg/
├── database/
│   ├── schema.sql          # Схема БД
│   └── seed.sql            # Тестовые данные
├── server/
│   ├── index.ts            # Главный файл сервера
│   ├── db.ts               # Подключение к PostgreSQL
│   ├── auth.ts             # JWT middleware
│   ├── audit.ts            # Audit logging
│   ├── routes_auth.ts      # Авторизация
│   ├── routes_admin.ts     # Админ-панель
│   ├── routes_blocks.ts    # Поиск блоков
│   ├── routes_policies.ts  # Учётные политики
│   └── routes_1c.ts        # Интеграция с 1С
├── scripts/
│   └── init-db.ts          # Инициализация БД
├── .env.example            # Пример переменных окружения
└── package.json
```

### Запуск в dev режиме
```bash
bun run dev
```

### Проверка типов
```bash
bun run typecheck
```

## 🚢 Деплой

### Railway / Render
1. Создайте PostgreSQL instance
2. Добавьте environment variables:
   - `DATABASE_URL`
   - `JWT_SECRET`
3. Запустите init-db.ts через Run Command
4. Деплойте приложение

### Docker (будет добавлено)
```bash
docker-compose up
```

## 📝 TODO для продакшена

- [ ] Реализовать полный парсинг Word-файлов (mammoth)
- [ ] Реализовать генерацию Word-документов (docx)
- [ ] Добавить email-уведомления
- [ ] Реализовать настоящую электронную подпись
- [ ] Добавить rate limiting
- [ ] Настроить HTTPS
- [ ] Добавить логирование в файлы/Sentry
- [ ] Написать unit/integration тесты
- [ ] Добавить Docker Compose
- [ ] CI/CD pipeline

## 👥 Авторы

**Команда SPACE**
- Захар Кондратьев
- Никита Мусиенко

Хакатон: **Лидеры цифровой трансформации 2025**

## 📄 Лицензия

MIT License
