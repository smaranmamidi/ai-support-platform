import axios from 'axios';
import { env } from '../config/env';

const aiClient = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: 15_000,
});

export interface TicketClassification {
  category: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
}

/**
 * Every call here is wrapped so that a failure or timeout in the AI service
 * degrades gracefully instead of breaking the ticket workflow — support
 * agents can still create/manage tickets even if OpenAI is down or slow.
 */
export async function suggestReply(ticketId: string, conversation: string): Promise<string | null> {
  try {
    const { data } = await aiClient.post('/suggest-reply', { ticket_id: ticketId, conversation });
    return data.suggestion as string;
  } catch (err) {
    console.error('[ai.service] suggestReply failed:', (err as Error).message);
    return null;
  }
}

export async function summarizeConversation(conversation: string): Promise<string | null> {
  try {
    const { data } = await aiClient.post('/summarize', { conversation });
    return data.summary as string;
  } catch (err) {
    console.error('[ai.service] summarizeConversation failed:', (err as Error).message);
    return null;
  }
}

export async function classifyTicket(subject: string, body: string): Promise<TicketClassification | null> {
  try {
    const { data } = await aiClient.post('/classify', { subject, body });
    return data as TicketClassification;
  } catch (err) {
    console.error('[ai.service] classifyTicket failed:', (err as Error).message);
    return null;
  }
}

export async function analyzeSentiment(text: string): Promise<string | null> {
  try {
    const { data } = await aiClient.post('/sentiment', { text });
    return data.sentiment as string;
  } catch (err) {
    console.error('[ai.service] analyzeSentiment failed:', (err as Error).message);
    return null;
  }
}
