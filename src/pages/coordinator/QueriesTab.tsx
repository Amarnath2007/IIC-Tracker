import React, { useState, useMemo } from 'react';
import type { QueryItem } from '@/types';
import { formatDate } from '@/utils/common';

interface QueriesTabProps {
  queries: QueryItem[];
  departments: any[];
  onUpdateQuery: (id: string, updates: Partial<QueryItem>) => Promise<void>;
  onDeleteQuery: (id: string) => Promise<void>;
  onRefresh?: () => Promise<void>;
}

export const QueriesTab: React.FC<QueriesTabProps> = ({
  queries,
  onUpdateQuery,
  onDeleteQuery,
  onRefresh,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('open');
  const [streamFilter, setStreamFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [qMsg, setQMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const filteredQueries = useMemo(() => {
    return queries.filter((q) => {
      if (statusFilter === 'open' && q.status === 'Resolved') return false;
      if (statusFilter && statusFilter !== 'open' && q.status !== statusFilter) return false;
      if (streamFilter && q.type !== streamFilter) return false;

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesQuery = (q.query || '').toLowerCase().includes(query);
        const matchesDept = (q.dept || '').toLowerCase().includes(query);
        const matchesFaculty = (q.faculty || '').toLowerCase().includes(query);
        const matchesReply = (q.reply || '').toLowerCase().includes(query);
        if (!matchesQuery && !matchesDept && !matchesFaculty && !matchesReply) return false;
      }

      return true;
    });
  }, [queries, statusFilter, streamFilter, searchTerm]);

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await onUpdateQuery(id, { status: status as any });
      setQMsg({ text: `Status updated to ${status}`, type: 'ok' });
      setTimeout(() => setQMsg(null), 3000);
    } catch {
      setQMsg({ text: 'Failed to update status', type: 'err' });
    }
  };

  const handleReplyBlur = async (id: string, oldReply: string, newReply: string) => {
    if (oldReply === newReply) return;
    try {
      await onUpdateQuery(id, { reply: newReply });
      setQMsg({ text: 'Reply saved', type: 'ok' });
      setTimeout(() => setQMsg(null), 3000);
    } catch {
      setQMsg({ text: 'Failed to save reply', type: 'err' });
    }
  };

  return (
    <section className="panel" id="tab-queries">
      <div className="box">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Queries from departments</h2>
          {onRefresh && (
            <button className="btn ghost small" type="button" onClick={onRefresh}>
              Refresh
            </button>
          )}
        </div>
        <p className="hint" style={{ margin: '8px 0 12px' }}>
          Difficulties raised on the submission page, including departments that could not submit their
          report. <b>Type your reply, then set the status to Resolved</b>: the faculty member gets your
          reply by email and sees it on the submission page.
        </p>

        {/* Filters */}
        <div className="filters">
          <select
            id="q_status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="open">Open and In Progress</option>
            <option value="">All queries</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            id="q_type"
            value={streamFilter}
            onChange={(e) => setStreamFilter(e.target.value)}
            aria-label="Filter by Aided or SF"
          >
            <option value="">Aided &amp; SF</option>
            <option value="Aided">Aided</option>
            <option value="SF">SF</option>
          </select>

          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search query, faculty, reply…"
            style={{ minWidth: '220px' }}
          />
        </div>

        {qMsg && (
          <span className={`msg ${qMsg.type}`} role="status" style={{ marginTop: '10px' }}>
            {qMsg.text}
          </span>
        )}

        {/* Queries Table */}
        <div className="scroll" style={{ marginTop: '16px' }}>
          {filteredQueries.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th className="n">#</th>
                  <th>Department</th>
                  <th>Faculty &amp; Contact</th>
                  <th>Submitted</th>
                  <th style={{ minWidth: '240px' }}>Difficulty / Query</th>
                  <th>Status</th>
                  <th style={{ minWidth: '200px' }}>Coordinator Reply</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredQueries.map((q, i) => (
                  <tr key={q.id}>
                    <td className="n">{i + 1}</td>
                    <td>
                      <b>{q.dept}</b> <span className="tag">{q.type}</span>
                    </td>
                    <td>
                      {q.faculty}
                      <div className="hint">{q.email || q.mobile}</div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(q.created_at)}</td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{q.query}</div>
                      {q.title && <div className="hint">Relates to: {q.title}</div>}
                    </td>
                    <td>
                      <select
                        className={`vsel v-${
                          q.status === 'Resolved' ? 'ok' : q.status === 'In Progress' ? 'warn' : 'bad'
                        }`}
                        value={q.status || 'Open'}
                        onChange={(e) => handleStatusChange(q.id, e.target.value)}
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="fw-in"
                        defaultValue={q.reply || ''}
                        onBlur={(e) => handleReplyBlur(q.id, q.reply || '', e.target.value)}
                        placeholder="Type reply to faculty…"
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn ghost small"
                        style={{ color: 'var(--bad)', borderColor: 'rgba(240,150,145,0.3)' }}
                        onClick={() => onDeleteQuery(q.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty" style={{ padding: '24px 0' }}>
              No queries match the selected filters.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
