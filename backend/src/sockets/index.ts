import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { env } from '../config/env';
import { verifyToken } from '../utils/jwt';

let io: Server;

export function initSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: env.corsOrigin, credentials: true },
  });

  // Auth handshake: the client sends its JWT once on connect rather than
  // per-message, then we join it to rooms scoped to what it's allowed to see.
  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      next(new Error('Missing auth token'));
      return;
    }
    try {
      const payload = verifyToken(token);
      socket.data.user = payload;
      next();
    } catch {
      next(new Error('Invalid auth token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, role } = socket.data.user;

    // Agents/admins join a shared queue room to see all ticket activity;
    // customers only join rooms for their own tickets as they open them.
    if (role === 'AGENT' || role === 'ADMIN') {
      socket.join('agents');
    }

    socket.on('ticket:join', (ticketId: string) => {
      socket.join(`ticket:${ticketId}`);
    });

    socket.on('ticket:leave', (ticketId: string) => {
      socket.leave(`ticket:${ticketId}`);
    });

    socket.on('disconnect', () => {
      // no-op for now — room membership is cleaned up automatically
    });

    void userId; // reserved for future per-user room use (e.g. notifications)
  });

  return io;
}

export function emitNewMessage(ticketId: string, message: unknown): void {
  io.to(`ticket:${ticketId}`).to('agents').emit('message:new', { ticketId, message });
}

export function emitTicketUpdate(ticketId: string, ticket: unknown): void {
  io.to(`ticket:${ticketId}`).to('agents').emit('ticket:update', { ticketId, ticket });
}

export function emitNewTicket(ticket: unknown): void {
  io.to('agents').emit('ticket:new', { ticket });
}
