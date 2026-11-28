import React, { useState, useMemo } from 'react';
import {
  Building2,
  Plus,
  Search,
  Trash2,
  Edit2,
  FileSpreadsheet,
  Check,
  X,
  Layers,
  Upload
} from 'lucide-react';
import type { Department, Report, DepartmentType } from '@/types';
import { StreamBadge } from '@/components/common/Badge';
import { exportDepartmentsToExcel } from '@/utils/export';

interface DepartmentsTabProps {
  departments: Department[];
  reports: Report[];
  onAddDepartment: (dept: Omit<Department, 'id'>) => Promise<void>;
  onBulkAddDepartments: (depts: Array<Omit<Department, 'id'>>) => Promise<void>;
  onUpdateDepartment: (id: string, updates: Partial<Department>) => Promise<void>;
  onDeleteDepartment: (id: string) => Promise<void>;
}

export const DepartmentsTab: React.FC<DepartmentsTabProps> = ({
  departments,
  reports,
  onAddDepartment,
  onBulkAddDepartments,
  onUpdateDepartment,
  onDeleteDepartment,
}) => {
  const [streamFilter, setStreamFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Add Department Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newType, setNewType] = useState<DepartmentType>('Aided');
  const [newName, setNewName] = useState('');
  const [newFaculty, setNewFaculty] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newEmail, setNewEmail] = useState('');

  // Bulk Add Modal
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');

  // Inline editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFaculty, setEditFaculty] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editEmail, setEditEmail] = useState('');

  const filteredDepts = useMemo(() => {
    return departments
      .filter((d) => {
        if (streamFilter && d.type !== streamFilter) return false;
        if (searchTerm.trim()) {
          const query = searchTerm.toLowerCase();
          const matchName = d.name.toLowerCase().includes(query);
          const matchFaculty = (d.faculty || '').toLowerCase().includes(query);
          const matchMobile = (d.mobile || '').includes(query);
          if (!matchName && !matchFaculty && !matchMobile) return false;
        }
        return true;
      })
      .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  }, [departments, streamFilter, searchTerm]);

  const handleStartEdit = (d: Department) => {
    setEditingId(d.id);
    setEditFaculty(d.faculty);
    setEditMobile(d.mobile);
    setEditEmail(d.email || '');
  };

  const handleSaveEdit = async (id: string) => {
    await onUpdateDepartment(id, {
      faculty: editFaculty.trim(),
      mobile: editMobile.trim(),
      email: editEmail.trim(),
    });
    setEditingId(null);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newFaculty.trim() || !newMobile.trim()) return;

    await onAddDepartment({
      type: newType,
      name: newName.trim(),
      faculty: newFaculty.trim(),
      mobile: newMobile.trim(),
      email: newEmail.trim(),
    });

    setNewName('');
    setNewFaculty('');
    setNewMobile('');
    setNewEmail('');
    setShowAddModal(false);
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkText.split('\n').map((l) => l.trim()).filter(Boolean);
    const toAdd: Array<Omit<Department, 'id'>> = [];

    lines.forEach((line) => {
      // Expecting CSV format: Type, Department, Faculty, Mobile, Email
      const parts = line.split(',').map((p) => p.trim());
      if (parts.length >= 4) {
        const type = parts[0].toLowerCase().includes('sf') ? 'SF' : 'Aided';
        toAdd.push({
          type: type as DepartmentType,
          name: parts[1],
          faculty: parts[2],
          mobile: parts[3],
          email: parts[4] || '',
        });
      }
    });

    if (toAdd.length) {
      await onBulkAddDepartments(toAdd);
      setBulkText('');
      setShowBulkModal(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Toolbar */}
      <div className="bg-white rounded-2xl p-5 border border-[#DFEAE2] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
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

          {/* Search Box */}
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#64756B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search department, faculty, mobile…"
              className="w-full text-xs border border-[#DFEAE2] rounded-xl pl-9 pr-3 py-2 bg-[#F5F9F6] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#198754] text-[#1C3027]"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={() => exportDepartmentsToExcel(departments, reports)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#145A42] bg-[#DDF3E8] hover:bg-[#BCE5D2] border border-[#BCE5D2] transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#198754]" />
            <span>Export Directory</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBulkModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#145A42] bg-[#F5F9F6] hover:bg-[#DDF3E8] border border-[#DFEAE2] transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Bulk Add</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#145A42] hover:bg-[#198754] shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Department</span>
          </button>
        </div>
      </div>

      {/* Departments Table */}
      <div className="bg-white rounded-2xl border border-[#DFEAE2] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#DFEAE2] bg-[#F5F9F6] text-[#64756B] font-semibold whitespace-nowrap">
                <th className="py-3 px-3 text-center">#</th>
                <th className="py-3 px-3">Stream</th>
                <th className="py-3 px-3">Department Name</th>
                <th className="py-3 px-3">Faculty Coordinator</th>
                <th className="py-3 px-3">Mobile Number</th>
                <th className="py-3 px-3">Email Address</th>
                <th className="py-3 px-3 text-center">Reports Filed</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFEAE2]">
              {filteredDepts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-psg-muted">
                    No departments match your filter.
                  </td>
                </tr>
              ) : (
                filteredDepts.map((d, i) => {
                  const isEditing = editingId === d.id;
                  const reportCount = reports.filter(
                    (r) => r.type === d.type && r.dept === d.name && r.faculty === d.faculty
                  ).length;

                  return (
                    <tr key={d.id} className="hover:bg-[#F5F9F6] transition-colors">
                      <td className="py-3 px-3 text-center text-[#64756B] font-bold">{i + 1}</td>
                      <td className="py-3 px-3">
                        <StreamBadge type={d.type} />
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#1C3027]">{d.name}</td>

                      {/* Faculty Name (Inline edit) */}
                      <td className="py-3 px-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editFaculty}
                            onChange={(e) => setEditFaculty(e.target.value)}
                            className="border border-[#198754] rounded-lg px-2 py-1 text-xs w-full bg-white focus:outline-none"
                          />
                        ) : (
                          <span className="font-semibold text-[#145A42]">{d.faculty}</span>
                        )}
                      </td>

                      {/* Mobile Number (Inline edit) */}
                      <td className="py-3 px-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editMobile}
                            onChange={(e) => setEditMobile(e.target.value)}
                            className="border border-psg-blue rounded px-2 py-1 text-xs w-full bg-white"
                          />
                        ) : (
                          <span className="text-psg-muted">{d.mobile}</span>
                        )}
                      </td>

                      {/* Email (Inline edit) */}
                      <td className="py-3 px-3">
                        {isEditing ? (
                          <input
                            type="email"
                            value={editEmail}
                            onChange={(e) => setEditEmail(e.target.value)}
                            className="border border-psg-blue rounded px-2 py-1 text-xs w-full bg-white"
                          />
                        ) : (
                          <span className="text-psg-muted">{d.email || '—'}</span>
                        )}
                      </td>

                      {/* Submitted reports */}
                      <td className="py-3 px-3 text-center font-bold text-psg-navy">
                        {reportCount}
                      </td>

                      {/* Action buttons */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(d.id)}
                              className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                              title="Save changes"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                              title="Cancel"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(d)}
                              className="p-1.5 text-slate-400 hover:text-psg-blue rounded hover:bg-slate-100"
                              title="Edit department"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteDepartment(d.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50"
                              title="Delete department"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Department Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleAddSubmit}
            className="bg-white rounded-2xl p-6 max-w-md w-full border border-psg-border shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-psg-border">
              <h3 className="text-base font-bold text-psg-navy">Add Department</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-psg-muted hover:text-psg-navy font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-psg-text mb-1">Stream</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Aided', 'SF'] as DepartmentType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setNewType(t)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold text-center ${
                        newType === t
                          ? 'bg-psg-navy text-white border-psg-navy'
                          : 'bg-white text-psg-text border-psg-border hover:bg-slate-50'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-psg-text mb-1">Department Name</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className="w-full border border-psg-border rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-psg-blue"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-psg-text mb-1">
                  Faculty Coordinator
                </label>
                <input
                  type="text"
                  value={newFaculty}
                  onChange={(e) => setNewFaculty(e.target.value)}
                  placeholder="e.g. Dr. R. Kannan"
                  className="w-full border border-psg-border rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-psg-blue"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-psg-text mb-1">Mobile Number</label>
                  <input
                    type="text"
                    value={newMobile}
                    onChange={(e) => setNewMobile(e.target.value)}
                    placeholder="9443210987"
                    className="w-full border border-psg-border rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-psg-blue"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-psg-text mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="kannan@psgcas.ac.in"
                    className="w-full border border-psg-border rounded-lg p-2.5 text-xs focus:ring-1 focus:ring-psg-blue"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-psg-muted hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-psg-navy hover:bg-psg-navy/90"
              >
                Save Department
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Add Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleBulkSubmit}
            className="bg-white rounded-2xl p-6 max-w-lg w-full border border-psg-border shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-psg-border">
              <h3 className="text-base font-bold text-psg-navy">Bulk Add Departments</h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="text-psg-muted hover:text-psg-navy font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <div className="text-xs text-psg-muted">
              Paste department rows in comma-separated format:
              <pre className="p-2.5 my-2 rounded bg-slate-100 text-[11px] font-mono text-psg-navy">
                Aided, Physics, Dr. K. Balakrishnan, 9842109876, balakrishnan@psgcas.ac.in{'\n'}
                SF, Biotechnology, Dr. D. Anand, 9894765432, anand@psgcas.ac.in
              </pre>
            </div>

            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={6}
              placeholder="Stream, Department, Faculty, Mobile, Email..."
              className="w-full text-xs font-mono border border-psg-border rounded-xl p-3 focus:outline-none focus:ring-1 focus:ring-psg-blue"
              required
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-psg-muted hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-psg-navy hover:bg-psg-navy/90"
              >
                Upload Rows
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
