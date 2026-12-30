import { Router } from 'express';
import { notesController } from '../controllers/notes.controller';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.use(requireAuth);

router.get('/', notesController.list);
router.post('/', notesController.create);
// Before /:id, or "export" would be read as a note id
router.get('/export', notesController.exportAll);
router.post('/import', notesController.importAll);
router.get('/:id', notesController.get);
router.put('/:id', notesController.update);
router.delete('/:id', notesController.remove);

export default router;
