import React, { useState, useEffect } from 'react';
import { X, KeyRound, Globe, Mail, ShieldCheck, CheckCircle2, AlertTriangle, ExternalLink, Server } from 'lucide-react';
import { JiraCredentials, ConnectionStatus, JiraInstanceType } from '../types/jira';
import { apiService, getStoredCredentials, saveCredentialsToStorage } from '../services/api';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCredentialsUpdated: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onCredentialsUpdated,
}) => {
  const [credentials, setCredentials] = useState<JiraCredentials>({
    jiraHost: 'https://galeno.atlassian.net',
    jiraType: 'cloud',
    jiraEmail: '',
    jiraToken: '',
  });

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionStatus | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCredentials(getStoredCredentials());
      setTestResult(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await apiService.testConnection(credentials);
      setTestResult(result);
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.response?.data?.message || err.message || 'Error de red al intentar conectar',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    saveCredentialsToStorage(credentials);
    onCredentialsUpdated();
    onClose();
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
        maxWidth: '560px',
        width: '100%',
        padding: '28px',
        borderRadius: 'var(--radius-lg)',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
      }}>
        
        {/* Modal Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <KeyRound size={22} color="var(--accent-indigo)" />
            <h2 style={{ fontSize: '1.25rem', color: 'var(--text-primary)' }}>Configuración de Acceso a Jira</h2>
          </div>
          <button onClick={onClose} className="btn btn-outline" style={{ padding: '6px' }}>
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>
          Configura tus datos de acceso para acceder a los proyectos de Galeno a través del backend NestJS.
        </p>

        {/* Credentials Form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Host URL */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              URL Base de Jira Galeno
            </label>
            <div style={{ position: 'relative' }}>
              <Globe size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                className="input-field"
                placeholder="https://galeno.atlassian.net o https://jira.galeno.com.ar"
                value={credentials.jiraHost}
                onChange={(e) => setCredentials({ ...credentials, jiraHost: e.target.value })}
                style={{ paddingLeft: '38px' }}
              />
            </div>
          </div>

          {/* Instance Type */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Tipo de Instancia
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <button
                type="button"
                className={`btn ${credentials.jiraType === 'cloud' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setCredentials({ ...credentials, jiraType: 'cloud' })}
                style={{ padding: '8px 12px', fontSize: '0.825rem' }}
              >
                <Globe size={14} />
                <span>Jira Cloud</span>
              </button>
              <button
                type="button"
                className={`btn ${credentials.jiraType === 'server' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setCredentials({ ...credentials, jiraType: 'server' })}
                style={{ padding: '8px 12px', fontSize: '0.825rem' }}
              >
                <Server size={14} />
                <span>Jira Server / Data Center</span>
              </button>
            </div>
          </div>

          {/* User Email / Username */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {credentials.jiraType === 'cloud' ? 'Email de Usuario' : 'Nombre de Usuario'}
            </label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                className="input-field"
                placeholder={credentials.jiraType === 'cloud' ? 'tu-email@galeno.com.ar' : 'tu-usuario-galeno'}
                value={credentials.jiraEmail}
                onChange={(e) => setCredentials({ ...credentials, jiraEmail: e.target.value })}
                style={{ paddingLeft: '38px' }}
              />
            </div>
          </div>

          {/* API Token / PAT */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {credentials.jiraType === 'cloud' ? 'Jira API Token' : 'Personal Access Token (PAT)'}
              </label>
              {credentials.jiraType === 'cloud' && (
                <a
                  href="https://id.atlassian.net/manage-profile/security/api-tokens"
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}
                >
                  <span>Generar Token en Atlassian</span>
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
            <div style={{ position: 'relative' }}>
              <ShieldCheck size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="password"
                className="input-field"
                placeholder="••••••••••••••••••••••••••••••••"
                value={credentials.jiraToken}
                onChange={(e) => setCredentials({ ...credentials, jiraToken: e.target.value })}
                style={{ paddingLeft: '38px' }}
              />
            </div>
          </div>

          {/* Test connection results banner */}
          {testResult && (
            <div style={{
              padding: '12px 16px',
              borderRadius: 'var(--radius-sm)',
              fontSize: '0.825rem',
              background: testResult.success ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)',
              border: `1px solid ${testResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(244, 63, 94, 0.3)'}`,
              color: testResult.success ? '#34d399' : '#fb7185',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px'
            }}>
              {testResult.success ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
              <div>
                <p style={{ fontWeight: 600 }}>{testResult.message}</p>
                {testResult.user && (
                  <p style={{ marginTop: '4px', opacity: 0.9 }}>
                    Usuario autenticado: <strong>{testResult.user.displayName}</strong> ({testResult.user.emailAddress || 'Galeno'})
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Modal Footer Actions */}
          <div style={{ display: 'flex', gap: '12px', marginTop: '10px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={handleTestConnection}
              className="btn btn-secondary"
              disabled={testing}
            >
              {testing ? 'Probando...' : 'Probar Conexión'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="btn btn-primary"
            >
              Guardar y Aplicar
            </button>
          </div>

        </div>

      </div>
    </div>
  );
};
