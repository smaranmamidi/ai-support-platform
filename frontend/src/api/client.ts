import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export type Role = 'CUSTOMER' | 'AGENT' | 'ADMIN';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface Message {
  id: string;
  body: string;
  isAiDraft: boolean;
  createdAt: string;
  author: { id: string; name: string; role: Role };
}

export interface Ticket {
  id: string;
  subject: string;
  status: TicketStatus;
  priority: TicketPriority;
  category?: string;
  sentiment?: string;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; email: string };
  agent?: { id: string; name: string; email: string } | null;
  messages?: Message[];
  _count?: { messages: number };
}

export async function login(email: string, password: string) {
  const { data } = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
  return data;
}

export async function register(email: string, password: string, name: string, role?: Role) {
  const { data } = await api.post<{ token: string; user: User }>('/auth/register', {
    email,
    password,
    name,
    role,
  });
  return data;
}

export async function fetchTickets(status?: TicketStatus) {
  const { data } = await api.get<Ticket[]>('/tickets', { params: status ? { status } : {} });
  return data;
}

export async function fetchTicket(id: string) {
  const { data } = await api.get<Ticket>(`/tickets/${id}`);
  return data;
}

export async function createTicket(subject: string, body: string) {
  const { data } = await api.post<Ticket>('/tickets', { subject, body });
  return data;
}

export async function sendMessage(ticketId: string, body: string) {
  const { data } = await api.post<Message>(`/tickets/${ticketId}/messages`, { body });
  return data;
}

export async function assignTicket(ticketId: string) {
  const { data } = await api.patch<Ticket>(`/tickets/${ticketId}/assign`, {});
  return data;
}

export async function updateTicketStatus(ticketId: string, status: TicketStatus) {
  const { data } = await api.patch<Ticket>(`/tickets/${ticketId}/status`, { status });
  return data;
}

export async function getSuggestedReply(ticketId: string) {
  const { data } = await api.get<{ suggestion: string }>(`/tickets/${ticketId}/ai/suggest-reply`);
  return data.suggestion;
}

export async function getSummary(ticketId: string) {
  const { data } = await api.get<{ summary: string }>(`/tickets/${ticketId}/ai/summary`);
  return data.summary;
}
