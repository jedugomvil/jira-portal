import React from 'react';
import { X, User, Calendar, Tag, AlertCircle, ExternalLink, Clock, CheckCircle2 } from 'lucide-react';
import { JiraIssue } from '../types/jira';
import { getStoredCredentials } from '../services/api';

interface IssueDetailModalProps {
  issue: JiraIssue | null;
  onClose: () => void;
}

export const IssueDetailModal: React.FC<IssueDetailModalProps> = ({ issue, onClose }) => {
  if (!issue) return null;

  const jiraHost = (getStoredCredentials().jiraHost || 'https://galeno.atlassian.net').trim().replace(/\/+$/, '');
  const jiraUrl = `${jiraHost}/browse/${issue.key}`;

  const formatDate = (isoStr?: string) => {
    if (!isoStr) return 'N/A';
    try {
      return new Date(isoStr).toLocaleDateString('es-AR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.75)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div className="glass-panel animate-fade-in" style={{
        maxWidth: '700px',
        width: '100%',
        maxHeight: '90vh',
        overflowY: 'auto',
        padding: '28px',
        borderRadius: 'var(--radius-lg)'
      }}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <a
                href={jiraUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir en Jira"
                style={{
                  fontSize: '0.9rem',
                  fontWeight: 800,
                  color: 'var(--accent-indigo)',
                  textDecoration: 'underline',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                {issue.key}
                <ExternalLink size={13} />
              </a>
              <span className="badge badge-in-progress">
                {issue.fields.status?.name || 'En Progreso'}
              </span>
            </div>
            <h2 style={{ fontSize: '1.3rem', color: 'var(--text-primary)', lineHeight: 1.3 }}>
              {issue.fields.summary}
            </h2>
          </div>
          <button onClick={onClose} className="btn btn-outline" style={{ padding: '6px' }}>
            <X size={18} />
          </button>
        </div>

        {/* Info Grid */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '14px',
          padding: '16px',
          background: 'rgba(15, 23, 42, 0.6)',
          borderRadius: 'var(--radius-sm)',
          marginBottom: '20px',
          border: '1px solid var(--border-color)',
          fontSize: '0.85rem'
        }}>
          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Asignado:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', fontWeight: 600 }}>
              <User size={14} color="var(--accent-cyan)" />
              <span>{issue.fields.assignee?.displayName || 'Sin Asignar'}</span>
            </div>
          </div>

          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Reportado Por:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', fontWeight: 500 }}>
              <User size={14} color="var(--text-secondary)" />
              <span>{issue.fields.reporter?.displayName || 'Galeno Team'}</span>
            </div>
          </div>

          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Prioridad:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', fontWeight: 600, color: '#fbbf24' }}>
              <AlertCircle size={14} />
              <span>{issue.fields.priority?.name || 'Alta'}</span>
            </div>
          </div>

          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Fecha Creación:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', color: 'var(--text-secondary)' }}>
              <Calendar size={14} />
              <span>{formatDate(issue.fields.created)}</span>
            </div>
          </div>
        </div>

        {/* Description section */}
        <div style={{ marginBottom: '24px' }}>
          <h4 style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>Descripción del Ticket</h4>
          <div style={{
            padding: '16px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px solid var(--border-color)',
            fontSize: '0.9rem',
            lineHeight: 1.6,
            color: 'var(--text-primary)',
            whiteSpace: 'pre-wrap'
          }}>
            {typeof issue.fields.description === 'string'
              ? issue.fields.description
              : 'Detalle de implementación registrado para el proyecto Galeno.'}
          </div>
        </div>

        {/* Footer buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button onClick={onClose} className="btn btn-secondary">
            Cerrar Detalle
          </button>
        </div>

      </div>
    </div>
  );
};
