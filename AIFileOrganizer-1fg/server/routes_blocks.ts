/**
 * ============================================================================
 * SPACE-Конструктор: Blocks Search Routes  
 * ============================================================================
 * API endpoints для поиска блоков (для бухгалтеров)
 * ============================================================================
 */

import { Router, Request, Response } from 'express';
import { query } from './db.js';
import { authenticateUser } from './auth.js';

const router = Router();

/**
 * GET /api/blocks/search
 * Поиск блоков с фильтрацией
 * Query params: q (текст), industry, account_type
 */
router.get('/api/blocks/search', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { q, industry, account_type } = req.query;
    
    let sql = `SELECT * FROM blocks WHERE status = 'утверждён'`;
    const params: any[] = [];
    let paramIndex = 1;

    // Полнотекстовый поиск
    if (q) {
      sql += ` AND to_tsvector('russian', title || ' ' || text) @@ plainto_tsquery('russian', $${paramIndex})`;
      params.push(q);
      paramIndex++;
    }

    // Фильтр по отрасли
    if (industry) {
      sql += ` AND (industry = $${paramIndex} OR industry = 'все')`;
      params.push(industry);
      paramIndex++;
    }

    // Фильтр по типу учёта
    if (account_type) {
      sql += ` AND (account_type = $${paramIndex} OR account_type = 'все')`;
      params.push(account_type);
      paramIndex++;
    }

    sql += ' ORDER BY number ASC';

    const result = await query(sql, params);

    res.json({
      success: true,
      blocks: result.rows,
      count: result.rows.length
    });
  } catch (error) {
    console.error('Ошибка поиска блоков:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * GET /api/blocks/:id
 * Получить блок по ID
 */
router.get('/api/blocks/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT * FROM blocks WHERE id = $1 AND status = 'утверждён'`,
      [req.params.id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Блок не найден' });
    }

    res.json({ success: true, block: result.rows[0] });
  } catch (error) {
    console.error('Ошибка получения блока:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

export default router;
