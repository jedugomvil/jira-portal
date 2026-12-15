import React, { useState, useMemo } from 'react';
import {
  FileText,
  Search,
  Download,
  Loader2,
  AlertCircle,
  CheckSquare,
  Square,
  Users,
  Tag,
  ClipboardList,
  ExternalLink,
} from 'lucide-react';
import { apiService, getStoredCredentials } from '../services/api';
import {
  ReleasePreview,
  ReleaseSummaryRow,
  ReleaseTypeGroup,
  ReleaseParticipant,
} from '../types/jira';

export const ReleaseGenerator: React.FC = () => {
  const jiraBaseUrl = (getStoredCredentials().jiraHost || 'https://galeno.atlassian.net').trim().replace(/\/+$/, '');
  const [exportFormat, setExportFormat] = useState<'docx' | 'pdf'>('docx');
  const [releaseKey, setReleaseKey] = useState('');
  const [version, setVersion] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [extraJql, setExtraJql] = useState('');

  const [preview, setPreview] = useState<ReleasePreview | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = releaseKey.trim().toUpperCase();
    if (!trimmed) {
      setError('Ingresa la clave del Jira de Release (ej. GAL-100 o GPSCOMER-500).');
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      const data = await apiService.previewRelease({
        releaseKey: trimmed,
        version: version.trim() || undefined,
        releaseDate: releaseDate.trim() || undefined,
        extraJql: extraJql.trim() || undefined,
      });
      setPreview(data);
      setSelectedKeys(new Set(data.issues.map((i) => i.key)));
      if (!version.trim() && data.version) setVersion(data.version);
      if (!releaseDate.trim() && data.fecha_liberacion && data.fecha_liberacion !== 'Por definir') {
        setReleaseDate(data.fecha_liberacion);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'No se pudo generar la vista previa del Release.';
      setError(msg);
      setPreview(null);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleIssueKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleAllKeys = () => {
    if (!preview) return;
    if (selectedKeys.size === preview.issues.length) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(preview.issues.map((i) => i.key)));
    }
  };

  // Recompute summary/groups dynamically when checkboxes change
  const computed = useMemo(() => {
    if (!preview) return null;
    const activeIssues = preview.issues.filter((i) => selectedKeys.has(i.key));

    const summaryMap = new Map<string, ReleaseSummaryRow>();
    for (const issue of activeIssues) {
      const k = `${issue.issueType}|||${issue.status}`;
      const existing = summaryMap.get(k);
      if (existing) existing.count += 1;
      else summaryMap.set(k, { issueType: issue.issueType, count: 1, status: issue.status });
    }
    const summaryRows = Array.from(summaryMap.values()).sort(
      (a, b) => a.issueType.localeCompare(b.issueType) || a.status.localeCompare(b.status),
    );

    const typeMap = new Map<string, typeof activeIssues>();
    for (const issue of activeIssues) {
      const list = typeMap.get(issue.issueType) || [];
      list.push(issue);
      typeMap.set(issue.issueType, list);
    }
    const typeGroups: ReleaseTypeGroup[] = Array.from(typeMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([issueType, issues]) => ({ issueType, issues }));

    const partMap = new Map<string, ReleaseParticipant>();
    for (const issue of activeIssues) {
      if (!issue.assigneeName || issue.assigneeName === 'Sin asignar') continue;
      const dedupKey = `${issue.assigneeName}|||${issue.assigneeEmail}`;
      if (!partMap.has(dedupKey)) {
        partMap.set(dedupKey, {
          displayName: issue.assigneeName,
          emailAddress: issue.assigneeEmail,
        });
      }
    }
    const participants = Array.from(partMap.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName),
    );

    return {
      total_issues: activeIssues.length,
      summaryRows,
      typeGroups,
      participants,
    };
  }, [preview, selectedKeys]);

  const handleExport = async (format: 'docx' | 'pdf') => {
    if (!preview) return;
    setError(null);
    setIsExporting(true);
    setExportFormat(format);
    try {
      const { blob, filename } = await apiService.exportReleaseDocx({
        releaseKey: preview.releaseKey,
        version: version.trim() || preview.version,
        releaseDate: releaseDate.trim() || preview.fecha_liberacion,
        extraJql: extraJql.trim() || undefined,
        includedIssueKeys: Array.from(selectedKeys),
      }, format);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || `Error al exportar el documento .${format}.`;
      setError(msg);
    } finally {
      setIsExporting(false);
    }
  };

  const thStyle: React.CSSProperties = {
    textAlign: 'left',
    padding: '10px 14px',
    fontSize: '0.78rem',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: 'var(--text-secondary)',
    borderBottom: '1px solid var(--border-color)',
    background: 'rgba(59, 130, 246, 0.08)',
  };

  const tdStyle: React.CSSProperties = {
    padding: '10px 14px',
    fontSize: '0.875rem',
    borderBottom: '1px solid var(--border-color)',
    color: 'var(--text-primary)',
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Search & Overrides Form */}
      <form
        onSubmit={handlePreview}
        className="glass-panel"
        style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FileText size={20} color="var(--accent-cyan)" />
              Generador de Documento de Release (.docx)
            </h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Ingresa la clave del Jira de Release existente (ej. <code style={{ color: 'var(--accent-cyan)' }}>GAL-100</code> en modo demo o tu ticket real). Se leerán automáticamente sus Issue Links, subtareas, hijos o Fix Version.
            </p>
          </div>
          {preview && (
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => handleExport('docx')}
                disabled={isExporting}
                className="btn btn-primary"
                style={{ minWidth: '210px' }}
              >
                {isExporting && exportFormat === 'docx' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                <span>{isExporting && exportFormat === 'docx' ? 'Generando Word...' : 'Descargar Release (.docx)'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleExport('pdf')}
                disabled={isExporting}
                className="btn btn-primary"
                style={{ minWidth: '210px' }}
              >
                {isExporting && exportFormat === 'pdf' ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                <span>{isExporting && exportFormat === 'pdf' ? 'Generando PDF...' : 'Descargar Release (.pdf)'}</span>
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Jira de Release *
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="Ej: GAL-100 o GPSCOMER-500"
              value={releaseKey}
              onChange={(e) => setReleaseKey(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Versión (opcional / override)
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="Ej: v1.4.0"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Fecha de liberación (opcional)
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="Ej: 15/12/2026"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              JQL adicional (opcional)
            </label>
            <input
              type="text"
              className="input-field"
              placeholder='Ej: project = GAL AND labels = "prod"'
              value={extraJql}
              onChange={(e) => setExtraJql(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button type="submit" disabled={isLoading} className="btn btn-primary">
            {isLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            <span>{isLoading ? 'Consultando Jira...' : 'Previsualizar Release'}</span>
          </button>
        </div>

        {error && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(244, 63, 94, 0.12)',
              border: '1px solid rgba(244, 63, 94, 0.35)',
              color: '#fda4af',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '0.875rem',
            }}
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Preview Sections */}
      {preview && computed && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Section 1: General Info */}
          <div className="glass-panel" style={{ padding: '22px' }}>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '14px', color: 'var(--accent-cyan)' }}>
              Información General de la Release
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-glass)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Aplicación</div>
                <div style={{ fontWeight: 600, marginTop: '2px' }}>{preview.aplicacion}</div>
              </div>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-glass)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Versión</div>
                <div style={{ fontWeight: 600, marginTop: '2px' }}>{version.trim() || preview.version}</div>
              </div>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-glass)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Fecha de liberación</div>
                <div style={{ fontWeight: 600, marginTop: '2px' }}>{releaseDate.trim() || preview.fecha_liberacion}</div>
              </div>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-glass)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Fecha de generación</div>
                <div style={{ fontWeight: 600, marginTop: '2px' }}>{preview.fecha_generacion}</div>
              </div>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-glass)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Release JIRA</div>
                <div style={{ fontWeight: 600, marginTop: '2px', color: 'var(--accent-indigo)' }}>{preview.release_jira}</div>
              </div>
            </div>
          </div>

          {/* Ticket Selection Checklist */}
          <div className="glass-panel" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ClipboardList size={18} color="var(--accent-indigo)" />
                Jiras relacionados al cambio ({selectedKeys.size} de {preview.issues.length} seleccionados)
              </h3>
              {preview.issues.length > 0 && (
                <button type="button" onClick={toggleAllKeys} className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>
                  {selectedKeys.size === preview.issues.length ? 'Desmarcar todos' : 'Seleccionar todos'}
                </button>
              )}
            </div>

            {preview.issues.length === 0 ? (
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                No se encontraron tickets vinculados a <strong>{preview.releaseKey}</strong> mediante Issue Links, Subtareas, Hijos o Fix Version. Puedes usar el campo <strong>JQL adicional</strong> arriba para incluirlos.
              </p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ ...thStyle, width: '44px' }}>Incluir</th>
                      <th style={thStyle}>Ticket</th>
                      <th style={thStyle}>Tipo</th>
                      <th style={thStyle}>Estado</th>
                      <th style={thStyle}>Prioridad</th>
                      <th style={thStyle}>Resumen</th>
                      <th style={{ ...thStyle, width: '90px' }}>Jira</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.issues.map((issue) => {
                      const checked = selectedKeys.has(issue.key);
                      return (
                        <tr
                          key={issue.key}
                          onClick={() => toggleIssueKey(issue.key)}
                          style={{ cursor: 'pointer', opacity: checked ? 1 : 0.45 }}
                        >
                          <td style={tdStyle}>
                            {checked ? <CheckSquare size={17} color="var(--accent-emerald)" /> : <Square size={17} color="var(--text-muted)" />}
                          </td>
                          <td style={{ ...tdStyle, fontWeight: 600, color: 'var(--accent-cyan)', whiteSpace: 'nowrap' }}>{issue.key}</td>
                          <td style={tdStyle}>{issue.issueType}</td>
                          <td style={tdStyle}><span className="badge badge-todo">{issue.status}</span></td>
                          <td style={tdStyle}>{issue.priority}</td>
                          <td style={tdStyle}>{issue.summary}</td>
                          <td style={tdStyle}>
                            <a
                              href={`${jiraBaseUrl}/browse/${issue.key}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="btn btn-secondary"
                              title={`Abrir ${issue.key} en Jira`}
                              style={{ padding: '4px 10px', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none', whiteSpace: 'nowrap' }}
                            >
                              <ExternalLink size={12} />
                              Abrir
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Section 2: Executive Summary */}
          <div className="glass-panel" style={{ padding: '22px' }}>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '8px', color: 'var(--accent-cyan)' }}>
              Resumen Ejecutivo
            </h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '14px' }}>
              El release contiene un total <strong style={{ color: 'var(--text-primary)' }}>{computed.total_issues}</strong> incidencias, distribuidas de la siguiente forma:
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Tipo</th>
                    <th style={thStyle}>Cantidad</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {computed.summaryRows.map((row, idx) => (
                    <tr key={`${row.issueType}-${row.status}-${idx}`}>
                      <td style={tdStyle}>{row.issueType}</td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{row.count}</td>
                      <td style={tdStyle}>{row.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sections 3 & 4: Issues by Type */}
          <div className="glass-panel" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-cyan)' }}>
              <Tag size={18} />
              Registro de Cambios e Issues por Tipo
            </h3>
            {computed.typeGroups.map((group) => (
              <div key={group.issueType} style={{ overflowX: 'auto' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, padding: '8px 14px', background: 'rgba(99, 102, 241, 0.16)', borderRadius: '8px 8px 0 0' }}>
                  Tipo: {group.issueType} ({group.issues.length})
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ ...thStyle, width: '140px' }}>Ticket</th>
                      <th style={{ ...thStyle, width: '140px' }}>Prioridad</th>
                      <th style={thStyle}>Resumen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.issues.map((issue) => (
                      <tr key={issue.key}>
                        <td style={{ ...tdStyle, fontWeight: 600 }}>{issue.key}</td>
                        <td style={tdStyle}>{issue.priority}</td>
                        <td style={tdStyle}>{issue.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          {/* Section 5: Participants */}
          <div className="glass-panel" style={{ padding: '22px' }}>
            <h3 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', color: 'var(--accent-cyan)' }}>
              <Users size={18} />
              Participantes ({computed.participants.length})
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Nombre y Apellido</th>
                    <th style={thStyle}>Email</th>
                  </tr>
                </thead>
                <tbody>
                  {computed.participants.map((p, idx) => (
                    <tr key={`${p.displayName}-${idx}`}>
                      <td style={tdStyle}>{p.displayName}</td>
                      <td style={{ ...tdStyle, color: 'var(--text-secondary)' }}>{p.emailAddress}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
