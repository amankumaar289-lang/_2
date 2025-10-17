/**
 * ============================================================================
 * SPACE-Конструктор: Database Initialization Script
 * ============================================================================
 * Создаёт схему БД и заполняет тестовыми данными
 * ============================================================================
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/space_constructor';

async function initDatabase() {
  console.log('🚀 Инициализация базы данных...\n');
  
  const client = new pg.Client({ connectionString: DATABASE_URL });
  
  try {
    await client.connect();
    console.log('✅ Подключение к PostgreSQL установлено');

    // Load and execute schema
    console.log('\n📋 Создание схемы БД...');
    const schemaSQL = readFileSync(join(__dirname, '..', 'database', 'schema.sql'), 'utf-8');
    await client.query(schemaSQL);
    console.log('✅ Схема создана');

    // Load and execute seed data
    console.log('\n🌱 Загрузка тестовых данных...');
    const seedSQL = readFileSync(join(__dirname, '..', 'database', 'seed.sql'), 'utf-8');
    await client.query(seedSQL);
    console.log('✅ Тестовые данные загружены');

    // Verify data
    const stats = await client.query(`
      SELECT 
        (SELECT COUNT(*) FROM organizations) as orgs,
        (SELECT COUNT(*) FROM users) as users,
        (SELECT COUNT(*) FROM blocks) as blocks
    `);

    console.log('\n📊 Статистика БД:');
    console.log(`   • Организации: ${stats.rows[0].orgs}`);
    console.log(`   • Пользователи: ${stats.rows[0].users}`);
    console.log(`   • Блоки: ${stats.rows[0].blocks}`);

    console.log('\n✅ Инициализация завершена успешно!\n');
    console.log('🔐 Тестовые учётные записи:');
    console.log('   Админ: admin@test.ru / admin123');
    console.log('   Руководитель: manager1@test.ru / manager123');
    console.log('   Бухгалтер: accountant1@test.ru / acc123\n');

  } catch (error) {
    console.error('❌ Ошибка инициализации:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  initDatabase();
}

export { initDatabase };
