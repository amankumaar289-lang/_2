/**
 * ============================================================================
 * SPACE-Конструктор: 1C Integration Routes
 * ============================================================================
 * API endpoints для интеграции с 1С
 * ============================================================================
 */

import { Router, Request, Response } from 'express';
import { query } from './db.js';
import { authenticateUser } from './auth.js';

const router = Router();

/**
 * GET /api/1c/policies/export
 * Экспорт политик для 1C (JSON)
 */
router.get('/api/1c/policies/export', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { organization_id } = req.query;

    // Проверка прав (только админ может экспортировать для всех)
    if (organization_id && req.user!.role !== 'админ') {
      return res.status(403).json({ success: false, error: 'Нет доступа' });
    }

    const orgId = organization_id || req.user!.organization_id;

    // Получаем утвержденные политики
    const policies = await query(
      `SELECT p.*, o.name as org_name, o.inn, o.kpp
       FROM policies p
       JOIN organizations o ON p.organization_id = o.id
       WHERE p.status = 'утверждена' AND p.organization_id = $1
       ORDER BY p.approved_at DESC`,
      [orgId]
    );

    // Для каждой политики получаем блоки
    const result = [];
    for (const policy of policies.rows) {
      const blocks = await query(
        `SELECT b.number, b.title, b.text, pb.order_number
         FROM policy_blocks pb
         JOIN blocks b ON pb.block_id = b.id
         WHERE pb.policy_id = $1
         ORDER BY pb.order_number ASC`,
        [policy.id]
      );

      result.push({
        policy_id: policy.id,
        organization: {
          name: policy.org_name,
          inn: policy.inn,
          kpp: policy.kpp
        },
        created_at: policy.created_at,
        approved_at: policy.approved_at,
        blocks: blocks.rows
      });
    }

    res.json({
      success: true,
      format: '1C_JSON_v1',
      timestamp: new Date().toISOString(),
      policies: result
    });
  } catch (error) {
    console.error('Ошибка экспорта для 1С:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * POST /api/1c/sync-status
 * Синхронизация статуса из 1С
 */
router.post('/api/1c/sync-status', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { policy_id, status_1c, sync_date } = req.body;

    if (!policy_id || !status_1c) {
      return res.status(400).json({ success: false, error: 'Отсутствуют обязательные поля' });
    }

    // Обновляем статус синхронизации
    await query(
      `UPDATE policies 
       SET sync_1c_status = $1, sync_1c_date = $2
       WHERE id = $3`,
      [status_1c, sync_date || new Date().toISOString(), policy_id]
    );

    res.json({
      success: true,
      message: 'Статус синхронизации обновлён'
    });
  } catch (error) {
    console.error('Ошибка синхронизации с 1С:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

export default router;
