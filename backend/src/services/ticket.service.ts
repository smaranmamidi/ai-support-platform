import { Role, TicketStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { cacheAside, invalidate } from '../config/redis';
import { classifyTicket, analyzeSentiment } from './ai.service';

interface CreateTicketInput {
  customerId: string;
  subject: string;
  body: string;
}

export async function createTicket({ customerId, subject, body }: CreateTicketInput) {
  // Run classification and sentiment in parallel — independent AI calls,
  // no reason to serialize them.
  const [classification, sentiment] = await Promise.all([
    classifyTicket(subject, body),
    analyzeSentiment(body),
  ]);

  const ticket = await prisma.ticket.create({
    data: {
      subject,
      customerId,
      category: classification?.category,
      priority: classification?.priority ?? 'MEDIUM',
      sentiment: sentiment ?? undefined,
      messages: {
        create: { authorId: customerId, body },
      },
    },
    include: { messages: true, customer: true },
  });

  await invalidate('tickets:list:*');
  return ticket;
}

interface ListTicketsParams {
  userId: string;
  role: Role;
  status?: TicketStatus;
}

export async function listTickets({ userId, role, status }: ListTicketsParams) {
  const cacheKey = `tickets:list:${role}:${userId}:${status ?? 'ALL'}`;

  return cacheAside(cacheKey, async () => {
    // Customers only ever see their own tickets. Agents/admins see the
    // full queue (optionally filtered by status) so they can triage.
    const where =
      role === 'CUSTOMER'
        ? { customerId: userId, ...(status ? { status } : {}) }
        : { ...(status ? { status } : {}) };

    return prisma.ticket.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        customer: { select: { id: true, name: true, email: true } },
        agent: { select: { id: true, name: true, email: true } },
        _count: { select: { messages: true } },
      },
    });
  });
}

export async function getTicketById(ticketId: string) {
  return prisma.ticket.findUnique({
    where: { id: ticketId },
    include: {
      customer: { select: { id: true, name: true, email: true } },
      agent: { select: { id: true, name: true, email: true } },
      messages: { orderBy: { createdAt: 'asc' }, include: { author: { select: { id: true, name: true, role: true } } } },
    },
  });
}

export async function assignTicket(ticketId: string, agentId: string) {
  const ticket = await prisma.ticket.update({
    where: { id: ticketId },
    data: { agentId, status: 'IN_PROGRESS' },
  });
  await invalidate('tickets:list:*');
  return ticket;
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus) {
  const ticket = await prisma.ticket.update({ where: { id: ticketId }, data: { status } });
  await invalidate('tickets:list:*');
  return ticket;
}

export async function addMessage(ticketId: string, authorId: string, body: string, isAiDraft = false) {
  const message = await prisma.message.create({
    data: { ticketId, authorId, body, isAiDraft },
    include: { author: { select: { id: true, name: true, role: true } } },
  });
  await prisma.ticket.update({ where: { id: ticketId }, data: { updatedAt: new Date() } });
  await invalidate('tickets:list:*');
  return message;
}

export async function getConversationText(ticketId: string): Promise<string> {
  const messages = await prisma.message.findMany({
    where: { ticketId },
    orderBy: { createdAt: 'asc' },
    include: { author: { select: { name: true, role: true } } },
  });
  return messages
    .map((m: (typeof messages)[number]) => `${m.author.role} (${m.author.name}): ${m.body}`)
    .join('\n');
}
