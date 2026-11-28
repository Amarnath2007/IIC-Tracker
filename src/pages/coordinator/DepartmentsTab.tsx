import React, { useState, useMemo } from 'react';
import type { Department, DepartmentType } from '@/types';
import { exportDepartmentsToExcel } from '@/utils/export';

interface DepartmentsTabProps {
  departments: Department[];
  reports?: any[];
  onAddDepartment: (dept: Omit<Department, 'id'>) => Promise<void>;
  onBulkAddDepartments: (depts: Array<Omit<Department, 'id'>>) => Promise<void>;
  onUpdateDepartment: (id: string, updates: Partial<Department>) => Promise<void>;
  onDeleteDepartment: (id: string) => Promise<void>;
}

export const DepartmentsTab: React.FC<DepartmentsTabProps> = ({
  departments,
  reports = [],
  onAddDepartment,
  onBulkAddDepartments,
  onUpdateDepartment,
  onDeleteDepartment,
}) => {
  const [streamFilter, setStreamFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Add Department Form
  const [newType, setNewType] = useState<DepartmentType>('Aided');
  const [newName, setNewName] = useState('');
  const [newFaculty, setNewFaculty] = useState('');
  const [newMobile, setNewMobile] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [addMsg, setAddMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  // Bulk Add
  const [bulkText, setBulkText] = useState('');
  const [bulkMsg, setBulkMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  // Inline editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFaculty, setEditFaculty] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [tableMsg, setTableMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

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
    try {
      await onUpdateDepartment(id, {
        faculty: editFaculty.trim(),
        mobile: editMobile.trim(),
        email: editEmail.trim(),
      });
      setTableMsg({ text: 'Changes saved', type: 'ok' });
      setEditingId(null);
      setTimeout(() => setTableMsg(null), 3000);
    } catch {
      setTableMsg({ text: 'Failed to save changes', type: 'err' });
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newFaculty.trim() || !newMobile.trim()) {
      setAddMsg({ text: 'Please fill in all required fields', type: 'err' });
      return;
    }

    try {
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
      setAddMsg({ text: `Department added: ${newName}`, type: 'ok' });
      setTimeout(() => setAddMsg(null), 3000);
    } catch {
      setAddMsg({ text: 'Failed to add department', type: 'err' });
    }
  };

  const handleBulkAdd = async () => {
    if (!bulkText.trim()) return;

    const lines = bulkText.split('\n');
    const toAdd: Array<Omit<Department, 'id'>> = [];

    for (const line of lines) {
      const parts = line.split(/[,\t]/).map((p) => p.trim());
      if (parts.length >= 4) {
        const typeStr = parts[0].toLowerCase().includes('sf') ? 'SF' : 'Aided';
        toAdd.push({
          type: typeStr as DepartmentType,
          name: parts[1],
          faculty: parts[2],
          mobile: parts[3],
          email: parts[4] || '',
        });
      }
    }

    if (toAdd.length === 0) {
      setBulkMsg({ text: 'No valid rows found. Format: Type, Dept, Faculty, Mobile, Email', type: 'err' });
      return;
    }

    try {
      await onBulkAddDepartments(toAdd);
      setBulkText('');
      setBulkMsg({ text: `Successfully added ${toAdd.length} department(s)`, type: 'ok' });
      setTimeout(() => setBulkMsg(null), 3000);
    } catch {
      setBulkMsg({ text: 'Failed to bulk add departments', type: 'err' });
    }
  };

  return (
    <section className="panel" id="tab-depts">
      {/* 1. Add department with faculty form */}
      <form className="box" id="deptForm" onSubmit={handleAddSubmit} noValidate>
        <h2>Add department with faculty</h2>
        <div className="grid" style={{ marginTop: '12px' }}>
          <label>
            Aided or SF
            <select
              id="d_type"
              value={newType}
              onChange={(e) => setNewType(e.target.value as DepartmentType)}
              required
            >
              <option value="Aided">Aided</option>
              <option value="SF">SF</option>
            </select>
          </label>
          <label>
            Department name
            <input
              id="d_name"
              required
              maxLength={150}
              placeholder="e.g. Commerce (CA)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
          </label>
          <label>
            Faculty name
            <input
              id="d_fac"
              required
              maxLength={120}
              placeholder="e.g. Dr. A. Kumar"
              value={newFaculty}
              onChange={(e) => setNewFaculty(e.target.value)}
            />
          </label>
          <label>
            Mobile number
            <input
              id="d_mob"
              required
              maxLength={15}
              placeholder="10-digit number"
              value={newMobile}
              onChange={(e) => setNewMobile(e.target.value)}
            />
          </label>
          <label>
            Email
            <input
              id="d_email"
              type="email"
              maxLength={150}
              placeholder="e.g. akumar@psgcas.ac.in"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
          </label>
        </div>
        <div className="row" style={{ marginTop: '14px' }}>
          <button className="btn" type="submit">
            Add
          </button>
          {addMsg && (
            <span className={`msg ${addMsg.type}`} role="status">
              {addMsg.text}
            </span>
          )}
        </div>
      </form>

      {/* 2. Add many at once */}
      <details className="box" style={{ marginTop: '20px' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--accent)' }}>
          Add many at once
        </summary>
        <p className="hint" style={{ margin: '8px 0 10px' }}>
          Paste one per line: <b>Aided or SF, Department, Faculty name, Mobile, Email</b>. You can
          copy five columns straight from Excel.
        </p>
        <textarea
          id="bulk"
          rows={6}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          placeholder={`Aided, Commerce, Dr. A. Kumar, 9876543210, akumar@psgcas.ac.in\nSF, Computer Science, Ms. B. Priya, 9123456780, bpriya@psgcas.ac.in`}
        />
        <div className="row" style={{ marginTop: '12px' }}>
          <button className="btn" type="button" id="bulkBtn" onClick={handleBulkAdd}>
            Add all
          </button>
          {bulkMsg && (
            <span className={`msg ${bulkMsg.type}`} role="status">
              {bulkMsg.text}
            </span>
          )}
        </div>
      </details>

      {/* 3. Departments on record */}
      <div className="box" style={{ marginTop: '20px' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Departments on record</h2>
          <div className="row" style={{ gap: '8px' }}>
            <button
              className="btn ghost small"
              type="button"
              id="xlsxDepts"
              onClick={() => exportDepartmentsToExcel(departments, reports || [])}
            >
              Download Excel
            </button>
          </div>
        </div>
        <p className="hint" style={{ margin: '6px 0 14px' }}>
          Click <b>Edit</b> to change a faculty coordinator's mobile number or email, then <b>Save</b>.
        </p>

        {/* Filters */}
        <div className="filters" style={{ marginBottom: '14px' }}>
          <select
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
            placeholder="Search department, faculty…"
            style={{ minWidth: '220px' }}
          />
        </div>

        {tableMsg && (
          <span className={`msg ${tableMsg.type}`} role="status" style={{ marginBottom: '12px', display: 'inline-block' }}>
            {tableMsg.text}
          </span>
        )}

        <div className="scroll">
          {filteredDepts.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th className="n">#</th>
                  <th>Stream</th>
                  <th>Department</th>
                  <th>Faculty Coordinator</th>
                  <th>Mobile Number</th>
                  <th>Email</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDepts.map((d, i) => {
                  const isEditing = editingId === d.id;
                  return (
                    <tr key={d.id}>
                      <td className="n">{i + 1}</td>
                      <td>
                        <span className="tag">{d.type}</span>
                      </td>
                      <td>
                        <b>{d.name}</b>
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            className="fw-in"
                            value={editFaculty}
                            onChange={(e) => setEditFaculty(e.target.value)}
                          />
                        ) : (
                          d.faculty
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            className="fw-in"
                            value={editMobile}
                            onChange={(e) => setEditMobile(e.target.value)}
                          />
                        ) : (
                          d.mobile
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            className="fw-in"
                            value={editEmail}
                            onChange={(e) => setEditEmail(e.target.value)}
                          />
                        ) : (
                          d.email || <span className="hint">—</span>
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {isEditing ? (
                          <div className="row" style={{ gap: '6px' }}>
                            <button
                              type="button"
                              className="btn small"
                              onClick={() => handleSaveEdit(d.id)}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className="btn ghost small"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="row" style={{ gap: '6px' }}>
                            <button
                              type="button"
                              className="btn ghost small"
                              onClick={() => handleStartEdit(d)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn ghost small"
                              style={{ color: 'var(--bad)', borderColor: 'rgba(240,150,145,0.3)' }}
                              onClick={() => onDeleteDepartment(d.id)}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty" style={{ padding: '24px 0' }}>
              No departments found matching the filter.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
