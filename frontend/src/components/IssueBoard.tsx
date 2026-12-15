import React, { useState } from 'react';
import { Search, Filter, Kanban, List, User, Tag, Calendar, AlertCircle, ArrowUpRight } from 'lucide-react';
import { JiraIssue, JiraProject } from '../types/jira';

interface IssueBoardProps {
  issues: JiraIssue[];
  projects: JiraProject[];
  selectedProjectKey: string;
  onSelectProjectKey: (key: string) => void;
  onSelectIssue: (issue: JiraIssue) => void;
  isLoading: boolean;
  onSearchJql: (jql: string) => void;
}

export const IssueBoard: React.FC<IssueBoardProps> = ({
  issues,
  projects,
  selectedProjectKey,
  onSelectProjectKey,
  onSelectIssue,
  isLoading,
  onSearchJql,
}) => {
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [customJql, setCustomJql] = useState('');

  const filteredIssues = issues.filter((issue) => {
    const summary = issue.fields?.summary || '';
    const key = issue.key || '';
    const assignee = issue.fields?.assignee?.displayName || '';
    const matchesSearch =
      summary.toLowerCase().includes(searchTerm.toLowerCase()) ||
      key.toLowerCase().includes(searchTerm.toLowerCase()) ||
      assignee.toLowerCase().includes(searchTerm.toLowerCase());

    const statusName = issue.fields?.status?.name?.toLowerCase() || '';
    let matchesStatus = true;
    if (statusFilter === 'todo') matchesStatus = statusName.includes('hacer') || statusName.includes('to do');
    if (statusFilter === 'in_progress') matchesStatus = statusName.includes('progres');
    if (statusFilter === 'review') matchesStatus = statusName.includes('revis');
    if (statusFilter === 'done') matchesStatus = statusName.includes('finaliz') || statusName.includes('done') || statusName.includes('resuel');

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (statusName: string = '') => {
    const s = statusName.toLowerCase();
    if (s.includes('progres')) return <span className="badge badge-in-progress">{statusName}</span>;
    if (s.includes('finaliz') || s.includes('done') || s.includes('resuel')) return <span className="badge badge-done">{statusName}</span>;
    if (s.includes('revis')) return <span className="badge badge-review">{statusName}</span>;
    return <span className="badge badge-todo">{statusName || 'Por Hacer'}</span>;
  };

  const handleJqlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchJql(customJql);
  };

  // Grouping for Kanban columns
  const todoIssues = filteredIssues.filter((i) => {
    const s = i.fields.status?.name?.toLowerCase() || '';
    return !s.includes('progres') && !s.includes('revis') && !s.includes('finaliz') && !s.includes('done') && !s.includes('resuel');
  });

  const inProgressIssues = filteredIssues.filter((i) => {
    const s = i.fields.status?.name?.toLowerCase() || '';
    return s.includes('progres') || s.includes('revis');
  });

  const doneIssues = filteredIssues.filter((i) => {
    const s = i.fields.status?.name?.toLowerCase() || '';
    return s.includes('finaliz') || s.includes('done') || s.includes('resuel');
  });

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* Top Filter Controls */}
      <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          
          {/* Project selector dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Proyecto:</span>
            <select
              className="input-field"
              value={selectedProjectKey}
              onChange={(e) => onSelectProjectKey(e.target.value)}
              style={{ width: 'auto', minWidth: '220px', fontWeight: 600, color: 'var(--accent-indigo)' }}
            >
              <option value="">Todos los proyectos Galeno</option>
              {projects.map((p) => (
                <option key={p.key} value={p.key}>
                  [{p.key}] {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div style={{ position: 'relative', flex: '1', minWidth: '260px' }}>
            <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-field"
              placeholder="Filtrar tickets por clave, título o asignado..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ paddingLeft: '42px' }}
            />
          </div>

          {/* View Toggle (Kanban vs Table) */}
          <div style={{ display: 'flex', background: 'rgba(15, 23, 42, 0.8)', padding: '4px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
            <button
              onClick={() => setViewMode('kanban')}
              className={`btn ${viewMode === 'kanban' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              <Kanban size={15} />
              <span>Kanban</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`btn ${viewMode === 'table' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              <List size={15} />
              <span>Lista</span>
            </button>
          </div>

        </div>

        {/* JQL Search bar input */}
        <form onSubmit={handleJqlSubmit} style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text"
            className="input-field"
            placeholder="Consulta JQL avanzada (ej. project = GAL AND status = 'In Progress' ORDER BY created DESC)"
            value={customJql}
            onChange={(e) => setCustomJql(e.target.value)}
            style={{ fontFamily: 'monospace', fontSize: '0.825rem' }}
          />
          <button type="submit" className="btn btn-secondary" style={{ whiteSpace: 'nowrap', padding: '8px 16px' }}>
            <Filter size={15} />
            <span>Ejecutar JQL</span>
          </button>
        </form>

      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
          Cargando tickets de Jira...
        </div>
      ) : filteredIssues.length === 0 ? (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '60px' }}>
          <AlertCircle size={44} color="var(--text-muted)" style={{ margin: '0 auto 12px auto' }} />
          <h3 style={{ fontSize: '1.1rem', color: 'var(--text-secondary)' }}>No hay tickets que coincidan</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>Prueba seleccionando otro proyecto o limpia la búsqueda.</p>
        </div>
      ) : viewMode === 'kanban' ? (

        /* KANBAN BOARD COLUMNS */
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', alignItems: 'start' }}>
          
          {/* Column: Por Hacer */}
          <div className="glass-panel" style={{ padding: '16px', background: 'rgba(15, 23, 42, 0.4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '10px', borderBottom: '2px solid rgba(59, 130, 246, 0.4)' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#60a5fa' }}>POR HACER</span>
              <span className="badge badge-todo">{todoIssues.length}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {todoIssues.map((issue) => (
                <IssueCard key={issue.id} issue={issue} onClick={() => onSelectIssue(issue)} getStatusBadge={getStatusBadge} />
              ))}
            </div>
          </div>

          {/* Column: En Progreso */}
          <div className="glass-panel" style={{ padding: '16px', background: 'rgba(15, 23, 42, 0.4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '10px', borderBottom: '2px solid rgba(245, 158, 11, 0.4)' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#fbbf24' }}>EN PROGRESO</span>
              <span className="badge badge-in-progress">{inProgressIssues.length}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {inProgressIssues.map((issue) => (
                <IssueCard key={issue.id} issue={issue} onClick={() => onSelectIssue(issue)} getStatusBadge={getStatusBadge} />
              ))}
            </div>
          </div>

          {/* Column: Finalizado */}
          <div className="glass-panel" style={{ padding: '16px', background: 'rgba(15, 23, 42, 0.4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '10px', borderBottom: '2px solid rgba(16, 185, 129, 0.4)' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#34d399' }}>FINALIZADO</span>
              <span className="badge badge-done">{doneIssues.length}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {doneIssues.map((issue) => (
                <IssueCard key={issue.id} issue={issue} onClick={() => onSelectIssue(issue)} getStatusBadge={getStatusBadge} />
              ))}
            </div>
          </div>

        </div>

      ) : (

        /* LIST / TABLE VIEW */
        <div className="glass-panel" style={{ padding: '0', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
            <thead>
              <tr style={{ background: 'rgba(255, 255, 255, 0.03)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '14px 18px' }}>Clave</th>
                <th style={{ padding: '14px 18px' }}>Resumen / Título</th>
                <th style={{ padding: '14px 18px' }}>Estado</th>
                <th style={{ padding: '14px 18px' }}>Prioridad</th>
                <th style={{ padding: '14px 18px' }}>Asignado</th>
                <th style={{ padding: '14px 18px' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {filteredIssues.map((issue) => (
                <tr
                  key={issue.id}
                  onClick={() => onSelectIssue(issue)}
                  style={{ borderBottom: '1px solid var(--border-color)', cursor: 'pointer', transition: 'background 0.2s ease' }}
                  className="table-row-hover"
                >
                  <td style={{ padding: '14px 18px', fontWeight: 700, color: 'var(--accent-indigo)' }}>
                    {issue.key}
                  </td>
                  <td style={{ padding: '14px 18px', fontWeight: 500, color: 'var(--text-primary)' }}>
                    {issue.fields.summary}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    {getStatusBadge(issue.fields.status?.name)}
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-secondary)' }}>
                    {issue.fields.priority?.name || 'Normal'}
                  </td>
                  <td style={{ padding: '14px 18px', color: 'var(--text-muted)' }}>
                    {issue.fields.assignee?.displayName || 'Sin asignar'}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <button className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                      <ArrowUpRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      )}

    </div>
  );
};

// Helper card for Kanban items
const IssueCard: React.FC<{ issue: JiraIssue; onClick: () => void; getStatusBadge: (status: string) => any }> = ({
  issue,
  onClick,
  getStatusBadge,
}) => {
  return (
    <div
      onClick={onClick}
      className="glass-panel glass-card-interactive"
      style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent-indigo)' }}>
          {issue.key}
        </span>
        {getStatusBadge(issue.fields.status?.name)}
      </div>

      <h4 style={{ fontSize: '0.9rem', color: 'var(--text-primary)', lineHeight: 1.4 }}>
        {issue.fields.summary}
      </h4>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.775rem', color: 'var(--text-muted)', paddingTop: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <User size={13} />
          <span>{issue.fields.assignee?.displayName || 'Sin asignar'}</span>
        </div>
        <span style={{
          fontSize: '0.7rem',
          padding: '2px 6px',
          borderRadius: '4px',
          background: 'rgba(255, 255, 255, 0.06)',
          color: 'var(--text-secondary)'
        }}>
          {issue.fields.priority?.name || 'Normal'}
        </span>
      </div>
    </div>
  );
};
