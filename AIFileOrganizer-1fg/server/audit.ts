/**
 * ============================================================================
 * SPACE-Конструктор: Audit Logging System
 * ============================================================================
 * Логирование всех действий пользователей для аудита
 * ============================================================================
 */

import { query } from './db.js';

/**
 * Типы действий для audit log
 */
export type AuditAction =
  | 'создал блок'
  | 'изменил блок'
  | 'утвердил блок'
  | 'архивировал блок'
  | 'создал политику'
  | 'изменил политику'
  | 'утвердил политику'
  | 'импортировал Word файл'
  | 'сгенерировал Word документ'
  | 'создал пользователя'
  | 'изменил пользователя'
  | 'удалил пользователя';

/**
 * Типы сущностей
 */
export type EntityType = 'block' | 'policy' | 'user' | 'organization';

/**
 * Запись действия пользователя в audit log
 * @param userId - ID пользователя
 * @param action - действие (например, "создал блок")
 * @param entityType - тип сущности (block, policy, user, organization)
 * @param entityId - ID сущности
 * @param details - дополнительные детали (JSON)
 */
export async function logAudit(
  userId: number,
  action: AuditAction,
  entityType: EntityType,
  entityId?: number,
  details?: any
) {
  try {
    await query(
      `INSERT INTO audit_log (user_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, action, entityType, entityId || null, details ? JSON.stringify(details) : null]
    );
  } catch (error) {
    // Не бросаем ошибку, чтобы не прерывать основную операцию
    console.error('Ошибка записи в audit log:', error);
  }
}

/**
 * Получить логи действий пользователя
 * @param userId - ID пользователя (опционально, если null - все пользователи)
 * @param limit - количество записей
 * @returns массив записей audit log
 */
export async function getAuditLogs(userId?: number, limit: number = 100) {
  const sql = userId
    ? 'SELECT * FROM audit_log WHERE user_id = $1 ORDER BY timestamp DESC LIMIT $2'
    : 'SELECT * FROM audit_log ORDER BY timestamp DESC LIMIT $1';
  
  const params = userId ? [userId, limit] : [limit];
  const result = await query(sql, params);
  
  return result.rows;
}

/**
 * Получить логи по сущности
 * @param entityType - тип сущности
 * @param entityId - ID сущности
 * @returns массив записей audit log
 */
export async function getEntityAuditLogs(entityType: EntityType, entityId: number) {
  const result = await query(
    'SELECT * FROM audit_log WHERE entity_type = $1 AND entity_id = $2 ORDER BY timestamp DESC',
    [entityType, entityId]
  );
  
  return result.rows;
}
