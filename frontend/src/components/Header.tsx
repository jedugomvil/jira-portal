import React from 'react';
import { Layers, Settings, CheckCircle2, AlertTriangle, Radio, RefreshCw } from 'lucide-react';
import { ConnectionStatus } from '../types/jira';

interface HeaderProps {
  connectionStatus: ConnectionStatus | null;
  onOpenSettings: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onSearchTicketByKey: (key: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  connectionStatus,
  onOpenSettings,
  onRefresh,
  isRefreshing,
  onSearchTicketByKey,
}) => {
  const [ticketKeyInput, setTicketKeyInput] = React.useState('');

  const handleTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (ticketKeyInput.trim()) {
      onSearchTicketByKey(ticketKeyInput.trim());
    }
  };

  return (
    <header className="glass-panel" style={{ borderRadius: 0, borderTop: 0, borderLeft: 0, borderRight: 0, padding: '16px 28px', marginBottom: '24px' }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px', flexWrap: 'wrap' }}>
        
        {/* Brand logo & title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #6366f1 0%, #0ea5e9 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 20px rgba(99, 102, 241, 0.4)'
          }}>
            <Layers size={24} color="#ffffff" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.4rem', background: 'linear-gradient(90deg, #ffffff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Jira Galeno Portal
            </h1>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Gateway Proxy & Dashboard de Proyectos Galeno
            </p>
          </div>
        </div>

        {/* Center: Ticket Quick Lookup Input */}
        <form onSubmit={handleTicketSubmit} style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1', maxWidth: '380px' }}>
          <input
            type="text"
            className="input-field"
            placeholder="Consultar Ticket Específico (ej. GSE-4156)..."
            value={ticketKeyInput}
            onChange={(e) => setTicketKeyInput(e.target.value)}
            style={{ fontSize: '0.85rem' }}
          />
          <button type="submit" className="btn btn-primary" style={{ padding: '8px 14px', whiteSpace: 'nowrap' }}>
            Consultar
          </button>
        </form>

        {/* Right side controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          
          {/* Connection status pill */}
          <div
            onClick={onOpenSettings}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 14px',
              borderRadius: '9999px',
              background: connectionStatus?.success
                ? 'rgba(16, 185, 129, 0.12)'
                : connectionStatus?.isMockMode
                ? 'rgba(245, 158, 11, 0.12)'
                : 'rgba(244, 63, 94, 0.12)',
              border: `1px solid ${
                connectionStatus?.success
                  ? 'rgba(16, 185, 129, 0.3)'
                  : connectionStatus?.isMockMode
                  ? 'rgba(245, 158, 11, 0.3)'
                  : 'rgba(244, 63, 94, 0.3)'
              }`,
              cursor: 'pointer',
              fontSize: '0.8rem',
              fontWeight: 500
            }}
          >
            {connectionStatus?.success ? (
              <>
                <CheckCircle2 size={14} color="#10b981" />
                <span style={{ color: '#34d399' }}>Conectado (Jira API)</span>
              </>
            ) : connectionStatus?.isMockMode ? (
              <>
                <Radio size={14} color="#f59e0b" />
                <span style={{ color: '#fbbf24' }}>Modo Demo (Previsualización)</span>
              </>
            ) : (
              <>
                <AlertTriangle size={14} color="#f43f5e" />
                <span style={{ color: '#fb7185' }}>Sin Credenciales / Error</span>
              </>
            )}
          </div>

          {/* Refresh button */}
          <button
            onClick={onRefresh}
            className="btn btn-secondary"
            title="Recargar datos de Jira"
            style={{ padding: '8px 12px' }}
          >
            <RefreshCw size={16} className={isRefreshing ? 'spin-animation' : ''} style={{ animation: isRefreshing ? 'spin 1s linear infinite' : 'none' }} />
          </button>

          {/* Settings button */}
          <button onClick={onOpenSettings} className="btn btn-primary" style={{ padding: '8px 16px' }}>
            <Settings size={16} />
            <span>Configuración</span>
          </button>
        </div>

      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </header>
  );
};
