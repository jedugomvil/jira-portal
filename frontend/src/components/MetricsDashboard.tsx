import React from 'react';
import { FolderKanban, CheckCircle2, Clock, AlertCircle, TrendingUp, Users, ArrowUpRight } from 'lucide-react';
import { JiraProject, JiraIssue } from '../types/jira';

interface MetricsDashboardProps {
  projects: JiraProject[];
  issues: JiraIssue[];
  onSelectProjectKey: (key: string) => void;
}

export const MetricsDashboard: React.FC<MetricsDashboardProps> = ({
  projects,
  issues,
  onSelectProjectKey,
}) => {
  const totalProjects = projects.length;
  const totalIssues = issues.length;
  
  const inProgressCount = issues.filter(
    (i) => i.fields.status?.name?.toLowerCase().includes('progres') || i.fields.status?.name?.toLowerCase().includes('revision')
  ).length;

  const doneCount = issues.filter(
    (i) => i.fields.status?.name?.toLowerCase().includes('finalizado') || i.fields.status?.name?.toLowerCase().includes('done') || i.fields.status?.name?.toLowerCase().includes('resuelto')
  ).length;

  const todoCount = Math.max(0, totalIssues - (inProgressCount + doneCount));

  const criticalCount = issues.filter(
    (i) => i.fields.priority?.name?.toLowerCase().includes('crític') || i.fields.priority?.name?.toLowerCase().includes('alt') || i.fields.priority?.name?.toLowerCase().includes('high')
  ).length;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* 4 Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '18px' }}>
        
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 500 }}>Proyectos Galeno</span>
            <div style={{ padding: '8px', borderRadius: '10px', background: 'rgba(99, 102, 241, 0.15)' }}>
              <FolderKanban size={20} color="#818cf8" />
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)' }}>{totalProjects}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--accent-indigo)', marginTop: '4px' }}>
            Portales, Apps Móviles & Backend
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 500 }}>Tickets en Progreso</span>
            <div style={{ padding: '8px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)' }}>
              <Clock size={20} color="#fbbf24" />
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fbbf24' }}>{inProgressCount}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Desarrollos activos en sprint
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 500 }}>Tickets Finalizados</span>
            <div style={{ padding: '8px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)' }}>
              <CheckCircle2 size={20} color="#34d399" />
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#34d399' }}>{doneCount}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Entregados con éxito
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 500 }}>Alta Prioridad / Críticos</span>
            <div style={{ padding: '8px', borderRadius: '10px', background: 'rgba(244, 63, 94, 0.15)' }}>
              <AlertCircle size={20} color="#fb7185" />
            </div>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fb7185' }}>{criticalCount}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Requieren atención prioritaria
          </div>
        </div>

      </div>

      {/* Progress bar & Breakdown */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <TrendingUp size={18} color="var(--accent-indigo)" />
          Estado General de Tickets Jira
        </h3>

        {/* Progress Bar Container */}
        <div style={{ width: '100%', height: '12px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '6px', overflow: 'hidden', display: 'flex', marginBottom: '16px' }}>
          <div style={{ width: `${totalIssues ? (doneCount / totalIssues) * 100 : 0}%`, background: 'var(--accent-emerald)', transition: 'width 0.5s ease' }} title={`Done: ${doneCount}`} />
          <div style={{ width: `${totalIssues ? (inProgressCount / totalIssues) * 100 : 0}%`, background: 'var(--accent-amber)', transition: 'width 0.5s ease' }} title={`In Progress: ${inProgressCount}`} />
          <div style={{ width: `${totalIssues ? (todoCount / totalIssues) * 100 : 0}%`, background: 'var(--accent-blue)', transition: 'width 0.5s ease' }} title={`To Do: ${todoCount}`} />
        </div>

        <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', fontSize: '0.875rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-emerald)' }}></span>
            <span style={{ color: 'var(--text-secondary)' }}>Finalizados ({doneCount})</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-amber)' }}></span>
            <span style={{ color: 'var(--text-secondary)' }}>En Progreso ({inProgressCount})</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--accent-blue)' }}></span>
            <span style={{ color: 'var(--text-secondary)' }}>Por Hacer ({todoCount})</span>
          </div>
        </div>
      </div>

      {/* Quick Access Projects Grid */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '1.1rem' }}>Proyectos Principales de Galeno</h3>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Haz clic en un proyecto para explorar sus tickets</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '16px' }}>
          {projects.map((project) => (
            <div
              key={project.id}
              className="glass-panel glass-card-interactive"
              onClick={() => onSelectProjectKey(project.key)}
              style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                  <span style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '6px',
                    background: 'rgba(99, 102, 241, 0.2)',
                    color: '#a5b4fc',
                    border: '1px solid rgba(99, 102, 241, 0.4)'
                  }}>
                    {project.key}
                  </span>
                  <ArrowUpRight size={18} color="var(--text-muted)" />
                </div>
                <h4 style={{ fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: '6px' }}>
                  {project.name}
                </h4>
                <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {project.description || 'Sin descripción adicional'}
                </p>
              </div>

              <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Users size={14} />
                  <span>Líder: {project.lead?.displayName || 'No asignado'}</span>
                </div>
                <span style={{ color: 'var(--accent-cyan)' }}>{project.projectCategory?.name || 'Galeno'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};
