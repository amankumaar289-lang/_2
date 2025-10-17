/**
 * ============================================================================
 * SPACE-Конструктор: Admin Routes
 * ============================================================================
 * API endpoints для админа (управление блоками, импорт Word)
 * ============================================================================
 */

import { Router, Request, Response } from 'express';
import multer from 'multer';
import { query } from './db.js';
import { authenticateUser, requireRole } from './auth.js';
import { logAudit } from './audit.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// Все routes требуют авторизации админа
router.use(authenticateUser, requireRole(['админ']));

/**
 * GET /api/admin/blocks
 * Получить список блоков с фильтрацией и пагинацией
 */
router.get('/api/admin/blocks', async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 50, status } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let sql = 'SELECT * FROM blocks';
    const params: any[] = [];

    if (status) {
      sql += ' WHERE status = $1';
      params.push(status);
    }

    sql += ` ORDER BY number ASC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(Number(limit), offset);

    const result = await query(sql, params);

    // Подсчёт общего количества
    const countSql = status ? 'SELECT COUNT(*) FROM blocks WHERE status = $1' : 'SELECT COUNT(*) FROM blocks';
    const countResult = await query(countSql, status ? [status] : []);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      success: true,
      blocks: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Ошибка получения блоков:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * GET /api/admin/blocks/:id
 * Получить блок по ID
 */
router.get('/api/admin/blocks/:id', async (req: Request, res: Response) => {
  try {
    const result = await query('SELECT * FROM blocks WHERE id = $1', [req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Блок не найден' });
    }

    res.json({ success: true, block: result.rows[0] });
  } catch (error) {
    console.error('Ошибка получения блока:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * POST /api/admin/blocks
 * Создать новый блок
 */
router.post('/api/admin/blocks', async (req: Request, res: Response) => {
  try {
    const { number, title, text, section, subsection, industry, account_type } = req.body;

    const result = await query(
      `INSERT INTO blocks (number, title, text, section, subsection, industry, account_type, status, version)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'черновик', 1)
       RETURNING *`,
      [number, title, text, section, subsection, industry, account_type]
    );

    await logAudit(req.user!.id, 'создал блок', 'block', result.rows[0].id);

    res.json({ success: true, block: result.rows[0] });
  } catch (error) {
    console.error('Ошибка создания блока:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * PUT /api/admin/blocks/:id
 * Обновить блок
 */
router.put('/api/admin/blocks/:id', async (req: Request, res: Response) => {
  try {
    const { title, text, section, subsection, industry, account_type } = req.body;

    const result = await query(
      `UPDATE blocks 
       SET title = $1, text = $2, section = $3, subsection = $4, industry = $5, account_type = $6, version = version + 1
       WHERE id = $7
       RETURNING *`,
      [title, text, section, subsection, industry, account_type, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Блок не найден' });
    }

    await logAudit(req.user!.id, 'изменил блок', 'block', parseInt(req.params.id));

    res.json({ success: true, block: result.rows[0] });
  } catch (error) {
    console.error('Ошибка обновления блока:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * POST /api/admin/blocks/:id/approve
 * Утвердить блок
 */
router.post('/api/admin/blocks/:id/approve', async (req: Request, res: Response) => {
  try {
    const result = await query(
      `UPDATE blocks SET status = 'утверждён', approved_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Блок не найден' });
    }

    await logAudit(req.user!.id, 'утвердил блок', 'block', parseInt(req.params.id));

    res.json({ success: true, block: result.rows[0] });
  } catch (error) {
    console.error('Ошибка утверждения блока:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * POST /api/admin/blocks/:id/archive
 * Архивировать блок
 */
router.post('/api/admin/blocks/:id/archive', async (req: Request, res: Response) => {
  try {
    const result = await query(
      `UPDATE blocks SET status = 'архивирован' WHERE id = $1 RETURNING *`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Блок не найден' });
    }

    await logAudit(req.user!.id, 'архивировал блок', 'block', parseInt(req.params.id));

    res.json({ success: true, block: result.rows[0] });
  } catch (error) {
    console.error('Ошибка архивирования блока:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * POST /api/admin/import-sup
 * Импорт Word файла СУП (упрощённая версия)
 */
router.post('/api/admin/import-sup', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'Файл не загружен' });
    }

    // TODO: Парсинг Word файла через mammoth
    // Временная заглушка
    res.json({
      success: true,
      message: 'Импорт Word файла в разработке',
      blocks_imported: 0
    });

    await logAudit(req.user!.id, 'импортировал Word файл', 'block');
  } catch (error) {
    console.error('Ошибка импорта:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

/**
 * GET /api/admin/audit
 * Получить audit logs
 */
router.get('/api/admin/audit', async (req: Request, res: Response) => {
  try {
    const { limit = 100 } = req.query;
    
    const result = await query(
      `SELECT a.*, u.email as user_email 
       FROM audit_log a 
       JOIN users u ON a.user_id = u.id 
       ORDER BY a.timestamp DESC 
       LIMIT $1`,
      [Number(limit)]
    );

    res.json({ success: true, logs: result.rows });
  } catch (error) {
    console.error('Ошибка получения логов:', error);
    res.status(500).json({ success: false, error: 'Ошибка сервера' });
  }
});

export default router;
