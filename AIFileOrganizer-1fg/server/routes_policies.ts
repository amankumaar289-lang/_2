/**
 * ============================================================================
 * SPACE-Конструктор: Policies Routes
 * ============================================================================
 * API endpoints для работы с учётными политиками
 * ============================================================================
 */

import { Router, Request, Response } from 'express';
import { query, getClient } from './db.js';
import { authenticateUser, requireOrganization } from './auth.js';
import { logAudit } from './audit.js';

const router = Router();

/**
 * POST /api/policies/auto-select
 * Автоподбор блоков для организации
 */
router.post('/api/policies/auto-select', authenticateUser, requireOrganization, async (req: Request, res: Response) => {
  try {
    // Получаем организацию пользователя
    const orgResult = await query(
      'SELECT industry, account_type FROM organizations WHERE id = $1',
      [req.user!.organization_id]
    );

    if (orgResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Организация не найдена' });
    }

    const { industry, account_type } = orgResult.rows[0];

    // Подбираем блоки
    const blocksResult = await query(
      `SELECT * FROM blocks 
       WHERE status = 'утверждён'
       AND (industry = $1 OR industry = 'все')
       AND (account_type = $2 OR account_type = 'все')
       ORDER BY number ASC`,
      [industry, account_type]
    );

    res.json({
      success: true,
      blocks: blocksResult.rows,
      count: blocksResult.rows.length
    });
  } catch (error) {
    console.error('Ошибка автоподбора:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * POST /api/policies/create
 * Создать учётную политику
 */
router.post('/api/policies/create', authenticateUser, requireOrganization, async (req: Request, res: Response) => {
  const client = await getClient();
  
  try {
    const { block_ids } = req.body;

    if (!block_ids || !Array.isArray(block_ids) || block_ids.length === 0) {
      return res.status(400).json({ success: false, error: 'Необходимо выбрать блоки' });
    }

    await client.query('BEGIN');

    // Создаём политику
    const policyResult = await client.query(
      `INSERT INTO policies (organization_id, created_by_user_id, status)
       VALUES ($1, $2, 'создана')
       RETURNING *`,
      [req.user!.organization_id, req.user!.id]
    );

    const policy = policyResult.rows[0];

    // Добавляем блоки
    for (let i = 0; i < block_ids.length; i++) {
      const blockId = block_ids[i];
      
      // Получаем версию блока
      const blockResult = await client.query('SELECT version FROM blocks WHERE id = $1', [blockId]);
      const version = blockResult.rows[0]?.version || 1;

      await client.query(
        `INSERT INTO policy_blocks (policy_id, block_id, block_version, order_number)
         VALUES ($1, $2, $3, $4)`,
        [policy.id, blockId, version, i + 1]
      );
    }

    await client.query('COMMIT');

    await logAudit(req.user!.id, 'создал политику', 'policy', policy.id);

    res.json({
      success: true,
      policy,
      download_url: `/api/policies/${policy.id}/download`
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Ошибка создания политики:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  } finally {
    client.release();
  }
});

/**
 * GET /api/policies
 * Получить список политик текущего пользователя
 */
router.get('/api/policies', authenticateUser, requireOrganization, async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT p.*, o.name as organization_name, u.email as created_by_email
       FROM policies p
       JOIN organizations o ON p.organization_id = o.id
       JOIN users u ON p.created_by_user_id = u.id
       WHERE p.organization_id = $1
       ORDER BY p.created_at DESC`,
      [req.user!.organization_id]
    );

    res.json({ success: true, policies: result.rows });
  } catch (error) {
    console.error('Ошибка получения политик:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * GET /api/policies/:id
 * Получить политику с блоками
 */
router.get('/api/policies/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Получаем политику
    const policyResult = await query(
      `SELECT p.*, o.name as organization_name, o.inn, o.kpp, o.industry, o.account_type
       FROM policies p
       JOIN organizations o ON p.organization_id = o.id
       WHERE p.id = $1`,
      [req.params.id]
    );

    if (policyResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Политика не найдена' });
    }

    const policy = policyResult.rows[0];

    // Проверка доступа
    if (req.user!.role !== 'админ' && policy.organization_id !== req.user!.organization_id) {
      return res.status(403).json({ success: false, error: 'Нет доступа к этой политике' });
    }

    // Получаем блоки
    const blocksResult = await query(
      `SELECT b.*, pb.order_number
       FROM policy_blocks pb
       JOIN blocks b ON pb.block_id = b.id
       WHERE pb.policy_id = $1
       ORDER BY pb.order_number ASC`,
      [req.params.id]
    );

    res.json({
      success: true,
      policy: {
        ...policy,
        blocks: blocksResult.rows
      }
    });
  } catch (error) {
    console.error('Ошибка получения политики:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * POST /api/policies/:id/approve
 * Утвердить политику (только руководитель)
 */
router.post('/api/policies/:id/approve', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { password } = req.body;

    // Только руководитель может утверждать
    if (req.user!.role !== 'руководитель') {
      return res.status(403).json({ success: false, error: 'Только руководитель может утверждать политику' });
    }

    // Получаем политику
    const policyResult = await query('SELECT * FROM policies WHERE id = $1', [req.params.id]);
    
    if (policyResult.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Политика не найдена' });
    }

    const policy = policyResult.rows[0];

    // Проверка что это политика его организации
    if (policy.organization_id !== req.user!.organization_id) {
      return res.status(403).json({ success: false, error: 'Нет доступа к этой политике' });
    }

    // В реальной системе здесь была бы проверка ЭП
    // Сейчас проверяем пароль
    if (!password) {
      return res.status(400).json({ success: false, error: 'Требуется пароль для подтверждения' });
    }

    // Утверждаем политику
    const result = await query(
      `UPDATE policies 
       SET status = 'утверждена', approved_by_user_id = $1, approved_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [req.user!.id, req.params.id]
    );

    await logAudit(req.user!.id, 'утвердил политику', 'policy', parseInt(req.params.id));

    res.json({
      success: true,
      message: 'Учётная политика утверждена',
      policy: result.rows[0]
    });
  } catch (error) {
    console.error('Ошибка утверждения политики:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * GET /api/policies/:id/download
 * Скачать Word документ (заглушка)
 */
router.get('/api/policies/:id/download', authenticateUser, async (req: Request, res: Response) => {
  // TODO: Генерация Word через docx
  res.json({
    success: true,
    message: 'Генерация Word документа в разработке',
    policy_id: req.params.id
  });
});

export default router;
