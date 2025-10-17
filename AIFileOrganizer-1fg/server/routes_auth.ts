/**
 * ============================================================================
 * SPACE-Конструктор: Authentication Routes
 * ============================================================================
 * API endpoints для авторизации
 * ============================================================================
 */

import { Router, Request, Response } from 'express';
import { query } from './db.js';
import { generateToken, verifyPassword, hashPassword, authenticateUser } from './auth.js';
import { logAudit } from './audit.js';

const router = Router();

/**
 * POST /api/auth/login
 * Вход в систему
 * 
 * Body: { email: string, password: string }
 * Returns: { success: true, token: string, user: {...} }
 */
router.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    // Валидация
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email и пароль обязательны'
      });
    }

    // Поиск пользователя
    const result = await query(
      'SELECT id, email, password_hash, role, organization_id FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: 'Неверный email или пароль'
      });
    }

    const user = result.rows[0];

    // Проверка пароля
    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: 'Неверный email или пароль'
      });
    }

    // Генерация токена
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
      organization_id: user.organization_id
    };
    
    const token = generateToken(tokenPayload);

    // Получение информации об организации
    let organization = null;
    if (user.organization_id) {
      const orgResult = await query(
        'SELECT id, name, industry, account_type FROM organizations WHERE id = $1',
        [user.organization_id]
      );
      if (orgResult.rows.length > 0) {
        organization = orgResult.rows[0];
      }
    }

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        organization
      }
    });
  } catch (error) {
    console.error('Ошибка при логине:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка сервера'
    });
  }
});

/**
 * POST /api/auth/register
 * Регистрация нового пользователя (только для админа)
 * 
 * Body: { email, password, role, organization_id? }
 * Returns: { success: true, user: {...} }
 */
router.post('/api/auth/register', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Только админ может создавать пользователей
    if (req.user!.role !== 'админ') {
      return res.status(403).json({
        success: false,
        error: 'Только админ может создавать пользователей'
      });
    }

    const { email, password, role, organization_id } = req.body;

    // Валидация
    if (!email || !password || !role) {
      return res.status(400).json({
        success: false,
        error: 'Email, пароль и роль обязательны'
      });
    }

    if (!['админ', 'бухгалтер', 'руководитель'].includes(role)) {
      return res.status(400).json({
        success: false,
        error: 'Недопустимая роль'
      });
    }

    // Проверка что email не занят
    const existingUser = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Пользователь с таким email уже существует'
      });
    }

    // Хэширование пароля
    const passwordHash = await hashPassword(password);

    // Создание пользователя
    const result = await query(
      `INSERT INTO users (email, password_hash, role, organization_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, role, organization_id`,
      [email, passwordHash, role, organization_id || null]
    );

    const newUser = result.rows[0];

    // Логирование
    await logAudit(req.user!.id, 'создал пользователя', 'user', newUser.id, {
      email: newUser.email,
      role: newUser.role
    });

    res.json({
      success: true,
      user: newUser
    });
  } catch (error) {
    console.error('Ошибка при регистрации:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка сервера'
    });
  }
});

/**
 * GET /api/auth/me
 * Получить информацию о текущем пользователе
 * 
 * Returns: { success: true, user: {...} }
 */
router.get('/api/auth/me', authenticateUser, async (req: Request, res: Response) => {
  try {
    // Получаем полную информацию о пользователе
    const result = await query(
      'SELECT id, email, role, organization_id FROM users WHERE id = $1',
      [req.user!.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Пользователь не найден'
      });
    }

    const user = result.rows[0];

    // Получаем организацию если есть
    let organization = null;
    if (user.organization_id) {
      const orgResult = await query(
        'SELECT id, name, inn, kpp, industry, account_type FROM organizations WHERE id = $1',
        [user.organization_id]
      );
      if (orgResult.rows.length > 0) {
        organization = orgResult.rows[0];
      }
    }

    res.json({
      success: true,
      user: {
        ...user,
        organization
      }
    });
  } catch (error) {
    console.error('Ошибка при получении профиля:', error);
    res.status(500).json({
      success: false,
      error: 'Ошибка сервера'
    });
  }
});

export default router;
