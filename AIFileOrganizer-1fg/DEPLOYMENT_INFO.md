# 🚀 SPACE-Конструктор: Deployment Info

## Публичный доступ

**Cloudflare Tunnel URL**: https://jewel-basics-specialized-cons.trycloudflare.com

⚠️ Примечание: Это временный tunnel для демонстрации. URL действителен пока работает процесс cloudflared.

---

## Доступные endpoints

### Публичные (без авторизации)
- **Health Check**: https://jewel-basics-specialized-cons.trycloudflare.com/api/health
- **Главная страница**: https://jewel-basics-specialized-cons.trycloudflare.com/
- **Презентация**: https://jewel-basics-specialized-cons.trycloudflare.com/presentation

### Требуют авторизации

#### Авторизация
```bash
# Регистрация
curl -X POST https://jewel-basics-specialized-cons.trycloudflare.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "full_name": "Test User",
    "role": "бухгалтер"
  }'

# Логин
curl -X POST https://jewel-basics-specialized-cons.trycloudflare.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@test.ru",
    "password": "admin123"
  }'

# Ответ содержит token:
# {"success": true, "token": "eyJhbG...", "user": {...}}
```

#### Поиск блоков
```bash
# Поиск (требуется токен авторизации)
curl "https://jewel-basics-specialized-cons.trycloudflare.com/api/blocks/search?q=амортизация" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Тестовые учётные записи

⚠️ **ВАЖНО**: База данных PostgreSQL недоступна в текущей конфигурации. Для полного функционирования требуется подключение к PostgreSQL.

Если вы настроите PostgreSQL и выполните `bun run scripts/init-db.ts`, будут доступны:

| Email | Пароль | Роль |
|-------|--------|------|
| admin@test.ru | admin123 | Админ |
| manager1@test.ru | manager123 | Руководитель |
| accountant1@test.ru | acc123 | Бухгалтер |

---

## Архитектура текущего деплоя

```
┌─────────────────────┐
│   Cloudflare Edge   │
│   trycloudflare.com │
└──────────┬──────────┘
           │ HTTPS
           ▼
┌─────────────────────┐
│  Cloudflared Tunnel │
│    (localhost)      │
└──────────┬──────────┘
           │ HTTP
           ▼
┌─────────────────────┐
│  Express Server     │
│  Node.js + TypeScript│
│  Port 5000          │
└─────────────────────┘
           ↓ (needs)
┌─────────────────────┐
│  PostgreSQL         │
│  (not configured)   │
└─────────────────────┘
```

---

## Статус компонентов

✅ **Работает**:
- Express сервер (Node.js v20.12.1)
- Cloudflare tunnel
- Health check endpoint
- Статические страницы (HTML)
- API routes infrastructure

❌ **Требует настройки**:
- PostgreSQL база данных
- JWT authentication (нужна БД для пользователей)
- Все CRUD операции (нужна БД)

---

## Для полного запуска

1. **Настройте PostgreSQL**:
```bash
# Создайте базу данных
createdb space_constructor

# Укажите DATABASE_URL в .env
echo "DATABASE_URL=postgresql://user:pass@host:5432/space_constructor" >> .env
```

2. **Инициализируйте БД**:
```bash
bun run scripts/init-db.ts
```

3. **Перезапустите сервер**:
```bash
pkill -f "tsx server/index"
npm run dev
```

---

## Мониторинг

### Проверка статуса сервера
```bash
# Health check
curl https://jewel-basics-specialized-cons.trycloudflare.com/api/health

# Ожидаемый ответ:
# {"status":"ok","timestamp":"2025-10-17T01:26:03.174Z"}
```

### Логи
- **Сервер**: `/tmp/space-server.log`
- **Cloudflared**: `/tmp/cloudflared.log`

### Процессы
```bash
# Проверка работающих процессов
ps aux | grep tsx
ps aux | grep cloudflared
```

---

## Остановка сервисов

```bash
# Остановить сервер
pkill -f "tsx server/index"

# Остановить cloudflared tunnel
pkill -f cloudflared
```

---

**Дата создания**: 2025-10-17  
**Версия**: 1.0.0-demo  
**Команда**: SPACE (Захар Кондратьев, Никита Мусиенко)
