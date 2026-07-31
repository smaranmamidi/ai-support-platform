import { Link } from 'react-router-dom';
import type { Ticket } from '../api/client';

const priorityColor: Record<string, string> = {
  LOW: '#6b7280',
  MEDIUM: '#2563eb',
  HIGH: '#d97706',
  URGENT: '#dc2626',
};

export default function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <Link to={`/tickets/${ticket.id}`} className="ticket-card">
      <div className="ticket-card-header">
        <span className="ticket-subject">{ticket.subject}</span>
        <span
          className="ticket-priority"
          style={{ backgroundColor: priorityColor[ticket.priority] ?? '#6b7280' }}
        >
          {ticket.priority}
        </span>
      </div>
      <div className="ticket-card-meta">
        <span>{ticket.status.replace('_', ' ')}</span>
        {ticket.category && <span> · {ticket.category}</span>}
        {ticket.sentiment && <span> · sentiment: {ticket.sentiment}</span>}
      </div>
      <div className="ticket-card-footer">
        <span>{ticket.customer.name}</span>
        <span>{ticket.agent ? `Assigned: ${ticket.agent.name}` : 'Unassigned'}</span>
      </div>
    </Link>
  );
}
