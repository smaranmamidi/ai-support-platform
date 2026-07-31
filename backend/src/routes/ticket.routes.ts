import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import * as ticketController from '../controllers/ticket.controller';
import * as aiController from '../controllers/ai.controller';

const router = Router();

router.use(authenticate);

router.post('/', ticketController.create);
router.get('/', ticketController.list);
router.get('/:id', ticketController.getById);
router.post('/:id/messages', ticketController.addMessage);

// Agent/admin-only actions
router.patch('/:id/assign', authorize('AGENT', 'ADMIN'), ticketController.assign);
router.patch('/:id/status', authorize('AGENT', 'ADMIN'), ticketController.updateStatus);

// AI-assisted actions — available to agents composing a response
router.get('/:id/ai/suggest-reply', authorize('AGENT', 'ADMIN'), aiController.getSuggestedReply);
router.get('/:id/ai/summary', authorize('AGENT', 'ADMIN'), aiController.getSummary);

export default router;
