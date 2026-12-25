import { NextFunction, Request, Response } from 'express';
import { noteQuerySchema, noteSchema, noteUpdateSchema, parseImportFile } from '../schemas/note.schema';
import { notesService } from '../services/notes.service';
import { ExportResponse, ImportResponse, NoteResponse, NotesResponse } from '../types';
import { AppError } from '../utils/AppError';
import { validate } from '../utils/validate';

// requireAuth runs before every notes route, so this only fails if the routes are wired wrong
function currentUserId(req: Request): string {
  if (!req.user) throw new AppError('Authentication required', 401);
  return req.user.id;
}

export const notesController = {
  async list(req: Request, res: Response<NotesResponse>, next: NextFunction): Promise<void> {
    try {
      const notes = await notesService.list(currentUserId(req), validate(noteQuerySchema, req.query));
      res.json({ notes });
    } catch (err) {
      next(err);
    }
  },

  async exportAll(req: Request, res: Response<ExportResponse>, next: NextFunction): Promise<void> {
    try {
      const userId = currentUserId(req);
      const notes = await notesService.exportAll(userId);
      req.log.info({ userId, count: notes.length }, 'Notes exported');
      res.attachment('notes.json').json({ notes });
    } catch (err) {
      next(err);
    }
  },

  async importAll(req: Request, res: Response<ImportResponse>, next: NextFunction): Promise<void> {
    try {
      const userId = currentUserId(req);
      const imported = await notesService.importAll(userId, parseImportFile(req.body));
      req.log.info({ userId, count: imported }, 'Notes imported');
      res.status(201).json({ imported });
    } catch (err) {
      next(err);
    }
  },

  async create(req: Request, res: Response<NoteResponse>, next: NextFunction): Promise<void> {
    try {
      const userId = currentUserId(req);
      const note = await notesService.create(userId, validate(noteSchema, req.body));
      req.log.info({ userId, noteId: note.id }, 'Note created');
      res.status(201).json({ note });
    } catch (err) {
      next(err);
    }
  },

  async get(req: Request, res: Response<NoteResponse>, next: NextFunction): Promise<void> {
    try {
      const note = await notesService.get(currentUserId(req), req.params.id);
      res.json({ note });
    } catch (err) {
      next(err);
    }
  },

  async update(req: Request, res: Response<NoteResponse>, next: NextFunction): Promise<void> {
    try {
      const userId = currentUserId(req);
      const note = await notesService.update(userId, req.params.id, validate(noteUpdateSchema, req.body));
      req.log.info({ userId, noteId: note.id }, 'Note updated');
      res.json({ note });
    } catch (err) {
      next(err);
    }
  },

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = currentUserId(req);
      await notesService.remove(userId, req.params.id);
      req.log.info({ userId, noteId: req.params.id }, 'Note deleted');
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
};
