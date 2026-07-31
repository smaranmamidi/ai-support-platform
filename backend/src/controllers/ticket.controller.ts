import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { TicketStatus } from '@prisma/client';
import { AppError } from '../middleware/errorHandler';
import * as ticketService from '../services/ticket.service';
import { emitNewMessage, emitNewTicket, emitTicketUpdate } from '../sockets';

const createTicketSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
});

const statusSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
});

const messageSchema = z.object({
  body: z.string().min(1),
});

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createTicketSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Subject and body are required');
    if (!req.user) throw new AppError(401, 'Not authenticated');

    const ticket = await ticketService.createTicket({
      customerId: req.user.userId,
      subject: parsed.data.subject,
      body: parsed.data.body,
    });
    emitNewTicket(ticket);
    res.status(201).json(ticket);
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new AppError(401, 'Not authenticated');
    const status = req.query.status as TicketStatus | undefined;
    const tickets = await ticketService.listTickets({
      userId: req.user.userId,
      role: req.user.role,
      status,
    });
    res.json(tickets);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const ticket = await ticketService.getTicketById(req.params.id);
    if (!ticket) throw new AppError(404, 'Ticket not found');

    // Customers may only view their own tickets.
    if (req.user?.role === 'CUSTOMER' && ticket.customerId !== req.user.userId) {
      throw new AppError(403, 'You do not have access to this ticket');
    }
    res.json(ticket);
  } catch (err) {
    next(err);
  }
}

export async function assign(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new AppError(401, 'Not authenticated');
    const ticket = await ticketService.assignTicket(req.params.id, req.user.userId);
    emitTicketUpdate(ticket.id, ticket);
    res.json(ticket);
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid status value');

    const ticket = await ticketService.updateTicketStatus(req.params.id, parsed.data.status);
    emitTicketUpdate(ticket.id, ticket);
    res.json(ticket);
  } catch (err) {
    next(err);
  }
}

export async function addMessage(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Message body is required');
    if (!req.user) throw new AppError(401, 'Not authenticated');

    const message = await ticketService.addMessage(req.params.id, req.user.userId, parsed.data.body);
    emitNewMessage(req.params.id, message);
    res.status(201).json(message);
  } catch (err) {
    next(err);
  }
}
