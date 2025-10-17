/**
 * ============================================================================
 * SPACE-Конструктор: PostgreSQL Database Connection
 * ============================================================================
 * Модуль для подключения к PostgreSQL базе данных
 * Использует pg (node-postgres) для работы с PostgreSQL
 * ============================================================================
 */

import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

/**
 * Connection Pool для PostgreSQL
 * Используется для эффективного управления подключениями
 */
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/space_constructor',
  max: 20, // максимум 20 подключений в пуле
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

/**
 * Инициализация подключения к базе данных
 * Вызывается при запуске сервера
 */
export async function initDatabase() {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    console.log('✅ PostgreSQL подключен:', result.rows[0].now);
    client.release();
    return true;
  } catch (error) {
    console.error('❌ Ошибка подключения к PostgreSQL:', error);
    console.error('   Проверьте переменную DATABASE_URL в .env');
    return false;
  }
}

/**
 * Устаревшее имя для initDatabase (для обратной совместимости)
 */
export async function testConnection() {
  return await initDatabase();
}

/**
 * Выполнение SQL запроса с параметрами
 * @param text - SQL запрос с плейсхолдерами $1, $2, etc.
 * @param params - Массив параметров для запроса
 * @returns Результат запроса
 */
export async function query(text: string, params?: any[]) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    
    // Логирование медленных запросов (более 100ms)
    if (duration > 100) {
      console.warn(`⚠️ Медленный запрос (${duration}ms):`, text.substring(0, 100));
    }
    
    return result;
  } catch (error) {
    console.error('❌ Ошибка SQL запроса:', error);
    console.error('Запрос:', text);
    console.error('Параметры:', params);
    throw error;
  }
}

/**
 * Получение клиента из пула для транзакций
 * Пример использования:
 * 
 * const client = await getClient();
 * try {
 *   await client.query('BEGIN');
 *   // ... выполнение запросов
 *   await client.query('COMMIT');
 * } catch (e) {
 *   await client.query('ROLLBACK');
 *   throw e;
 * } finally {
 *   client.release();
 * }
 */
export async function getClient() {
  return await pool.connect();
}

/**
 * Graceful shutdown - закрытие всех подключений
 */
export async function closePool() {
  await pool.end();
  console.log('🔌 PostgreSQL pool закрыт');
}

/**
 * Alias для closePool (для совместимости с index.ts)
 */
export async function closeDatabase() {
  return await closePool();
}

// Обработка завершения процесса
process.on('SIGINT', async () => {
  await closePool();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await closePool();
  process.exit(0);
});
