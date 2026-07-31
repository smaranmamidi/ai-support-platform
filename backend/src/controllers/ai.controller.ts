import { Request, Response, NextFunction } from 'express';
import { AppError } from '../middleware/errorHandler';
import { getConversationText } from '../services/ticket.service';
import { suggestReply, summarizeConversation } from '../services/ai.service';

export async function getSuggestedReply(req: Request, res: Response, next: NextFunction) {
  try {
    const conversation = await getConversationText(req.params.id);
    if (!conversation) throw new AppError(404, 'No conversation found for this ticket');

    const suggestion = await suggestReply(req.params.id, conversation);
    if (!suggestion) throw new AppError(502, 'AI service unavailable — try again shortly');

    res.json({ suggestion });
  } catch (err) {
    next(err);
  }
}

export async function getSummary(req: Request, res: Response, next: NextFunction) {
  try {
    const conversation = await getConversationText(req.params.id);
    if (!conversation) throw new AppError(404, 'No conversation found for this ticket');

    const summary = await summarizeConversation(conversation);
    if (!summary) throw new AppError(502, 'AI service unavailable — try again shortly');

    res.json({ summary });
  } catch (err) {
    next(err);
  }
}
