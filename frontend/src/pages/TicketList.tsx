import { FormEvent, useEffect, useState } from 'react';
import * as api from '../api/client';
import type { Ticket } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../hooks/useSocket';
import TicketCard from '../components/TicketCard';

export default function TicketList() {
  const { user, logout } = useAuth();
  const socket = useSocket();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api
      .fetchTickets()
      .then(setTickets)
      .finally(() => setLoading(false));
  }, []);

  // Live updates: new tickets append, updates to existing tickets patch in place.
  useEffect(() => {
    if (!socket) return;

    const onNewTicket = ({ ticket }: { ticket: Ticket }) => {
      setTickets((prev) => [ticket, ...prev]);
    };
    const onTicketUpdate = ({ ticket }: { ticket: Ticket }) => {
      setTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, ...ticket } : t)));
    };

    socket.on('ticket:new', onNewTicket);
    socket.on('ticket:update', onTicketUpdate);

    return () => {
      socket.off('ticket:new', onNewTicket);
      socket.off('ticket:update', onTicketUpdate);
    };
  }, [socket]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const ticket = await api.createTicket(subject, body);
      setTickets((prev) => [ticket, ...prev]);
      setSubject('');
      setBody('');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Tickets</h1>
        <div>
          <span>{user?.name} ({user?.role})</span>
          <button onClick={logout}>Log out</button>
        </div>
      </header>

      {user?.role === 'CUSTOMER' && (
        <form onSubmit={handleCreate} className="new-ticket-form">
          <h2>New ticket</h2>
          <input
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
          />
          <textarea
            placeholder="Describe your issue"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
          <button type="submit" disabled={creating}>
            {creating ? 'Submitting...' : 'Submit ticket'}
          </button>
        </form>
      )}

      {loading ? (
        <p>Loading tickets...</p>
      ) : tickets.length === 0 ? (
        <p>No tickets yet.</p>
      ) : (
        <div className="ticket-list">
          {tickets.map((t) => (
            <TicketCard key={t.id} ticket={t} />
          ))}
        </div>
      )}
    </div>
  );
}
