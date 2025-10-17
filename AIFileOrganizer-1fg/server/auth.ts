/**
 * ============================================================================
 * SPACE-Конструктор: Authentication Middleware
 * ============================================================================
 * JWT авторизация и middleware для защиты роутов
 * ============================================================================
 */

import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Request, Response, NextFunction } from 'express';
import { query } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production-min-32-chars';
const JWT_EXPIRES_IN = '7d'; // токен действителен 7 дней

/**
 * Интерфейс пользователя в токене
 */
export interface JWTUser {
  id: number;
  email: string;
  role: 'админ' | 'бухгалтер' | 'руководитель';
  organization_id: number | null;
}

/**
 * Расширяем Request для добавления user
 */
declare global {
  namespace Express {
    interface Request {
      user?: JWTUser;
    }
  }
}

/**
 * Генерация JWT токена для пользователя
 * @param user - объект пользователя из БД
 * @returns JWT токен
 */
export function generateToken(user: JWTUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Проверка JWT токена
 * @param token - JWT токен
 * @returns Данные пользователя или null
 */
export function verifyToken(token: string): JWTUser | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTUser;
  } catch (error) {
    return null;
  }
}

/**
 * Хэширование пароля
 * @param password - пароль в открытом виде
 * @returns хэш пароля
 */
export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 10);
}

/**
 * Проверка пароля
 * @param password - пароль в открытом виде
 * @param hash - хэш из БД
 * @returns true если пароль совпадает
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

/**
 * Middleware: проверка авторизации
 * Извлекает токен из заголовка Authorization и проверяет его
 * Добавляет req.user если токен валидный
 */
export async function authenticateUser(req: Request, res: Response, next: NextFunction) {
  try {
    // Получаем токен из заголовка Authorization: Bearer <token>
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        success: false, 
        error: 'Требуется авторизация. Отсутствует токен.' 
      });
    }

    const token = authHeader.substring(7); // убираем "Bearer "
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ 
        success: false, 
        error: 'Невалидный или истёкший токен' 
      });
    }

    // Проверяем что пользователь существует в БД
    const result = await query(
      'SELECT id, email, role, organization_id FROM users WHERE id = $1',
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ 
        success: false, 
        error: 'Пользователь не найден' 
      });
    }

    // Добавляем пользователя в request
    req.user = {
      id: result.rows[0].id,
      email: result.rows[0].email,
      role: result.rows[0].role,
      organization_id: result.rows[0].organization_id
    };

    next();
  } catch (error) {
    console.error('Ошибка аутентификации:', error);
    return res.status(500).json({ 
      success: false, 
      error: 'Ошибка сервера при проверке токена' 
    });
  }
}

/**
 * Middleware: проверка роли пользователя
 * @param roles - массив разрешённых ролей
 * @returns Express middleware
 * 
 * Пример использования:
 * app.get('/api/admin/blocks', authenticateUser, requireRole(['админ']), handler)
 */
export function requireRole(roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        error: 'Требуется авторизация' 
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        error: `Доступ запрещён. Требуется роль: ${roles.join(' или ')}` 
      });
    }

    next();
  };
}

/**
 * Middleware: проверка что пользователь принадлежит организации
 * Используется для ограничения доступа к данным только своей организации
 */
export function requireOrganization(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ 
      success: false, 
      error: 'Требуется авторизация' 
    });
  }

  if (!req.user.organization_id) {
    return res.status(403).json({ 
      success: false, 
      error: 'У пользователя нет привязки к организации' 
    });
  }

  next();
}
