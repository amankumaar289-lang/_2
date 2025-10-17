-- ============================================================================
-- SPACE-Конструктор: Схема базы данных PostgreSQL
-- ============================================================================
-- Создано для хакатона "Лидеры цифровой трансформации 2025"
-- Команда SPACE: Захар Кондратьев, Никита Мусиенко
-- ============================================================================

-- Таблица пользователей
-- Хранит информацию о пользователях системы (админ, бухгалтер, руководитель)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('админ', 'бухгалтер', 'руководитель')),
    organization_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индекс для быстрого поиска по email
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ============================================================================

-- Таблица организаций
-- Хранит информацию о государственных организациях Москвы
CREATE TABLE IF NOT EXISTS organizations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(500) NOT NULL,
    inn VARCHAR(12) NOT NULL,
    kpp VARCHAR(9) NOT NULL,
    industry VARCHAR(100) NOT NULL CHECK (industry IN ('финансы', 'образование', 'здравоохранение', 'жкх', 'транспорт', 'все')),
    account_type VARCHAR(50) NOT NULL CHECK (account_type IN ('бюджетный', 'бухгалтерский')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_organizations_inn ON organizations(inn);
CREATE INDEX IF NOT EXISTS idx_organizations_industry ON organizations(industry);

-- ============================================================================

-- Внешний ключ от users к organizations
ALTER TABLE users 
ADD CONSTRAINT fk_users_organization 
FOREIGN KEY (organization_id) 
REFERENCES organizations(id) 
ON DELETE SET NULL;

-- ============================================================================

-- Таблица блоков СУП (Стандартизированная Учётная Политика)
-- Хранит отдельные блоки учётной политики
CREATE TABLE IF NOT EXISTS blocks (
    id SERIAL PRIMARY KEY,
    number VARCHAR(20) NOT NULL,
    title VARCHAR(500) NOT NULL,
    text TEXT NOT NULL,
    section VARCHAR(500),
    subsection VARCHAR(500),
    industry VARCHAR(100) NOT NULL CHECK (industry IN ('финансы', 'образование', 'здравоохранение', 'жкх', 'транспорт', 'все')),
    account_type VARCHAR(50) NOT NULL CHECK (account_type IN ('бюджетный', 'бухгалтерский', 'все')),
    status VARCHAR(20) NOT NULL DEFAULT 'черновик' CHECK (status IN ('черновик', 'утверждён', 'архивирован')),
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP
);

-- Индексы для быстрого поиска и фильтрации
CREATE INDEX IF NOT EXISTS idx_blocks_number ON blocks(number);
CREATE INDEX IF NOT EXISTS idx_blocks_status ON blocks(status);
CREATE INDEX IF NOT EXISTS idx_blocks_industry ON blocks(industry);
CREATE INDEX IF NOT EXISTS idx_blocks_account_type ON blocks(account_type);
CREATE INDEX IF NOT EXISTS idx_blocks_search ON blocks USING gin(to_tsvector('russian', title || ' ' || text));

-- ============================================================================

-- Таблица учётных политик
-- Хранит созданные учётные политики для организаций
CREATE TABLE IF NOT EXISTS policies (
    id SERIAL PRIMARY KEY,
    organization_id INTEGER NOT NULL,
    created_by_user_id INTEGER NOT NULL,
    approved_by_user_id INTEGER,
    status VARCHAR(20) NOT NULL DEFAULT 'черновик' CHECK (status IN ('черновик', 'создана', 'утверждена')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (approved_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- Индексы
CREATE INDEX IF NOT EXISTS idx_policies_organization ON policies(organization_id);
CREATE INDEX IF NOT EXISTS idx_policies_status ON policies(status);

-- ============================================================================

-- Таблица связи политики с блоками
-- Хранит какие блоки включены в каждую политику и в каком порядке
CREATE TABLE IF NOT EXISTS policy_blocks (
    id SERIAL PRIMARY KEY,
    policy_id INTEGER NOT NULL,
    block_id INTEGER NOT NULL,
    block_version INTEGER NOT NULL DEFAULT 1,
    order_number INTEGER NOT NULL,
    FOREIGN KEY (policy_id) REFERENCES policies(id) ON DELETE CASCADE,
    FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE RESTRICT
);

-- Индексы
CREATE INDEX IF NOT EXISTS idx_policy_blocks_policy ON policy_blocks(policy_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_policy_blocks_unique ON policy_blocks(policy_id, block_id);

-- ============================================================================

-- Таблица логирования действий (audit log)
-- Хранит историю всех действий пользователей для аудита
CREATE TABLE IF NOT EXISTS audit_log (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL CHECK (entity_type IN ('block', 'policy', 'user', 'organization')),
    entity_id INTEGER,
    details JSONB,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_audit_log_user ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_timestamp ON audit_log(timestamp DESC);

-- ============================================================================
-- ГОТОВО! База данных настроена для SPACE-Конструктора
-- ============================================================================
