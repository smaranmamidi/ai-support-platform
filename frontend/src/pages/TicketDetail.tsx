import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import * as api from '../api/client';
import type { Message, Ticket, TicketStatus } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../hooks/useSocket';

const STATUSES: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const socket = useSocket();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [aiLoading, setAiLoading] = useState<'reply' | 'summary' | null>(null);
  const [summary, setSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api.fetchTicket(id).then(setTicket);
  }, [id]);

  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('ticket:join', id);

    const onNewMessage = ({ ticketId, message }: { ticketId: string; message: Message }) => {
      if (ticketId !== id) return;
      setTicket((prev) => (prev ? { ...prev, messages: [...(prev.messages ?? []), message] } : prev));
    };
    const onTicketUpdate = ({ ticketId, ticket: updated }: { ticketId: string; ticket: Ticket }) => {
      if (ticketId !== id) return;
      setTicket((prev) => (prev ? { ...prev, ...updated } : prev));
    };

    socket.on('message:new', onNewMessage);
    socket.on('ticket:update', onTicketUpdate);

    return () => {
      socket.emit('ticket:leave', id);
      socket.off('message:new', onNewMessage);
      socket.off('ticket:update', onTicketUpdate);
    };
  }, [socket, id]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!id || !reply.trim()) return;
    setSending(true);
    try {
      await api.sendMessage(id, reply);
      setReply('');
    } finally {
      setSending(false);
    }
  }

  async function handleSuggestReply() {
    if (!id) return;
    setAiLoading('reply');
    try {
      const suggestion = await api.getSuggestedReply(id);
      setReply(suggestion);
    } catch {
      setReply((prev) => prev); // leave whatever the agent had typed
    } finally {
      setAiLoading(null);
    }
  }

  async function handleSummarize() {
    if (!id) return;
    setAiLoading('summary');
    try {
      setSummary(await api.getSummary(id));
    } finally {
      setAiLoading(null);
    }
  }

  async function handleAssignToMe() {
    if (!id) return;
    const updated = await api.assignTicket(id);
    setTicket((prev) => (prev ? { ...prev, ...updated } : prev));
  }

  async function handleStatusChange(status: TicketStatus) {
    if (!id) return;
    const updated = await api.updateTicketStatus(id, status);
    setTicket((prev) => (prev ? { ...prev, ...updated } : prev));
  }

  if (!ticket) return <p>Loading...</p>;

  const isAgent = user?.role === 'AGENT' || user?.role === 'ADMIN';

  return (
    <div className="page">
      <header className="page-header">
        <h1>{ticket.subject}</h1>
        <div className="ticket-meta-bar">
          <span>{ticket.priority}</span>
          <span>{ticket.category}</span>
          <span>sentiment: {ticket.sentiment ?? 'n/a'}</span>
        </div>
      </header>

      {isAgent && (
        <div className="agent-controls">
          {!ticket.agent && <button onClick={handleAssignToMe}>Assign to me</button>}
          <select value={ticket.status} onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button onClick={handleSummarize} disabled={aiLoading === 'summary'}>
            {aiLoading === 'summary' ? 'Summarizing...' : 'AI: Summarize thread'}
          </button>
        </div>
      )}

      {summary && (
        <div className="ai-summary">
          <strong>AI summary:</strong> {summary}
        </div>
      )}

      <div className="message-list">
        {(ticket.messages ?? []).map((m) => (
          <div key={m.id} className={`message ${m.author.role === 'CUSTOMER' ? 'from-customer' : 'from-agent'}`}>
            <div className="message-author">
              {m.author.name} ({m.author.role}){m.isAiDraft ? ' · AI draft' : ''}
            </div>
            <div className="message-body">{m.body}</div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSend} className="reply-form">
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Write a reply..."
          required
        />
        <div className="reply-actions">
          {isAgent && (
            <button type="button" onClick={handleSuggestReply} disabled={aiLoading === 'reply'}>
              {aiLoading === 'reply' ? 'Drafting...' : 'AI: Suggest reply'}
            </button>
          )}
          <button type="submit" disabled={sending}>
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}
