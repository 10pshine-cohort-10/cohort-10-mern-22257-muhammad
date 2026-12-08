import { NextFunction, Request, Response } from 'express';
import { loginSchema, signupSchema } from '../schemas/auth.schema';
import { authService } from '../services/auth.service';
import { AuthResult, UserResponse } from '../types';
import { AppError } from '../utils/AppError';
import { validate } from '../utils/validate';

export const authController = {
  async signup(req: Request, res: Response<AuthResult>, next: NextFunction): Promise<void> {
    try {
      const input = validate(signupSchema, req.body);
      const result = await authService.signup(input);
      req.log.info({ userId: result.user.id }, 'User signed up');
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response<AuthResult>, next: NextFunction): Promise<void> {
    try {
      const input = validate(loginSchema, req.body);
      const result = await authService.login(input);
      req.log.info({ userId: result.user.id }, 'User logged in');
      res.json(result);
    } catch (err) {
      if (err instanceof AppError && err.status === 401) {
        req.log.warn('Failed login attempt');
      }
      next(err);
    }
  },

  // Tokens aren't stored on the server, so logging out is the client dropping its token.
  // This route is here so the logout shows up in the logs.
  logout(req: Request, res: Response): void {
    req.log.info({ userId: req.user?.id }, 'User logged out');
    res.status(204).end();
  },

  async me(req: Request, res: Response<UserResponse>, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401);
      }
      const user = await authService.getCurrentUser(req.user.id);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  },
};
