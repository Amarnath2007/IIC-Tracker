import React, { useState, useMemo } from 'react';
import {
  MessageSquare,
  Search,
  Trash2,
  Send,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';
import type { QueryItem, QueryStatus } from '@/types';
import { StatusBadge, StreamBadge } from '@/components/common/Badge';
import { formatDate, formatShortQuarter, formatMonthLabel } from '@/utils/common';

interface QueriesTabProps {
  queries: QueryItem[];
  onUpdateQuery: (id: string, updates: Partial<QueryItem>) => Promise<void>;
  onDeleteQuery: (id: string) => Promise<void>;
}

export const QueriesTab: React.FC<QueriesTabProps> = ({
  queries,
  onUpdateQuery,
  onDeleteQuery,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('open');
  const [streamFilter, setStreamFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [savingId, setSavingId] = useState<string | null>(null);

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

  const handleReplySave = async (id: string, reply: string) => {
    setSavingId(id);
    await onUpdateQuery(id, { reply });
    setSavingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Search and Filters */}
      <div className="bg-white rounded-2xl p-5 border border-[#DFEAE2] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs font-semibold border border-[#DFEAE2] rounded-xl px-3 py-2 bg-white text-[#145A42] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="open">Open &amp; In Progress</option>
            <option value="">All Queries</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
          </select>

          {/* Stream Filter */}
          <select
            value={streamFilter}
            onChange={(e) => setStreamFilter(e.target.value)}
            className="text-xs font-semibold border border-[#DFEAE2] rounded-xl px-3 py-2 bg-white text-[#145A42] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="">Aided &amp; SF</option>
            <option value="Aided">Aided only</option>
            <option value="SF">SF only</option>
          </select>

          {/* Search Input */}
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#64756B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search query, faculty, reply…"
              className="w-full text-xs border border-[#DFEAE2] rounded-xl pl-9 pr-3 py-2 bg-[#F5F9F6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#198754] text-[#1C3027]"
            />
          </div>
        </div>

        <div className="text-xs text-[#64756B]">
          Showing <b>{filteredQueries.length}</b> of <b>{queries.length}</b> queries
        </div>
      </div>

      {/* Queries Table */}
      <div className="bg-white rounded-2xl border border-[#DFEAE2] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#DFEAE2] bg-[#F5F9F6] text-[#64756B] font-semibold whitespace-nowrap">
                <th className="py-3 px-3">Received</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Faculty &amp; Contact</th>
                <th className="py-3 px-3">Period</th>
                <th className="py-3 px-3" style={{ minWidth: 220 }}>
                  Faculty Query / Difficulty
                </th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3" style={{ minWidth: 220 }}>
                  Coordinator Reply
                </th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFEAE2]">
              {filteredQueries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#64756B]">
                    No queries match the selected criteria.
                  </td>
                </tr>
              ) : (
                filteredQueries.map((q) => (
                  <tr key={q.id} className="hover:bg-[#F5F9F6] transition-colors">
                    <td className="py-3 px-3 text-[#64756B] whitespace-nowrap">
                      {formatDate(q.created_at)}
                    </td>

                    <td className="py-3 px-3">
                      <span className="font-bold text-[#145A42] block">{q.dept}</span>
                      <StreamBadge type={q.type} />
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-semibold text-[#1C3027] block">{q.faculty}</span>
                      {q.mobile && <span className="text-[11px] text-[#64756B] block">{q.mobile}</span>}
                      {q.email && <span className="text-[10px] text-[#64756B] block">{q.email}</span>}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-semibold text-[#145A42] block">
                        {formatShortQuarter(q.quarter)}
                      </span>
                      <span className="text-[11px] text-[#64756B]">
                        {formatMonthLabel(q.month)}
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <p className="font-medium text-[#1C3027] bg-[#F5F9F6] p-2.5 rounded-xl border border-[#DFEAE2] leading-relaxed">
                        {q.query}
                      </p>
                      {q.report_id ? (
                        <span className="inline-block mt-1 text-[10px] font-semibold text-[#145A42] bg-[#DDF3E8] px-2 py-0.5 rounded-lg border border-[#BCE5D2]">
                          Report attached ({q.title || 'Untitled'})
                        </span>
                      ) : (
                        <span className="inline-block mt-1 text-[10px] font-semibold text-[#D97706] bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                          Query only (no file)
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <select
                        value={q.status}
                        onChange={(e) =>
                          onUpdateQuery(q.id, { status: e.target.value as QueryStatus })
                        }
                        className="text-xs font-semibold rounded-xl border border-[#DFEAE2] px-2.5 py-1.5 bg-white text-[#145A42] focus:outline-none focus:ring-1 focus:ring-[#198754]"
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </td>

                    <td className="py-3 px-3">
                      <textarea
                        defaultValue={q.reply || ''}
                        onBlur={(e) => {
                          if (e.target.value !== (q.reply || '')) {
                            handleReplySave(q.id, e.target.value);
                          }
                        }}
                        placeholder="Type reply to faculty…"
                        rows={2}
                        className="w-full text-xs border border-[#DFEAE2] rounded-xl p-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
                      />
                      {savingId === q.id && (
                        <span className="text-[10px] text-[#198754] font-semibold mt-0.5 block">
                          Saving reply…
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onDeleteQuery(q.id)}
                        className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-lg hover:bg-rose-50 transition-colors"
                        title="Delete query"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
