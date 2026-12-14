import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { MetricsDashboard } from './components/MetricsDashboard';
import { ProjectList } from './components/ProjectList';
import { IssueBoard } from './components/IssueBoard';
import { SettingsModal } from './components/SettingsModal';
import { IssueDetailModal } from './components/IssueDetailModal';
import { ReleaseGenerator } from './components/ReleaseGenerator';
import { apiService } from './services/api';
import { JiraProject, JiraIssue, ConnectionStatus } from './types/jira';
import { LayoutDashboard, FolderKanban, Ticket, FileText } from 'lucide-react';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'projects' | 'issues' | 'release'>('dashboard');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus | null>(null);
  
  const [projects, setProjects] = useState<JiraProject[]>([]);
  const [issues, setIssues] = useState<JiraIssue[]>([]);
  const [selectedProjectKey, setSelectedProjectKey] = useState<string>('');

  const [isLoadingProjects, setIsLoadingProjects] = useState<boolean>(false);
  const [isLoadingIssues, setIsLoadingIssues] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [selectedIssue, setSelectedIssue] = useState<JiraIssue | null>(null);

  // Initial load
  const loadData = async () => {
    setIsRefreshing(true);
    try {
      // Test connection
      const conn = await apiService.testConnection();
      setConnectionStatus(conn);

      // Fetch Projects
      setIsLoadingProjects(true);
      const projList = await apiService.getProjects();
      setProjects(projList);
      setIsLoadingProjects(false);

      // Default project key
      const defaultKey = projList.length > 0 ? projList[0].key : 'GAL';
      if (!selectedProjectKey) {
        setSelectedProjectKey(defaultKey);
      }

      // Fetch Issues
      setIsLoadingIssues(true);
      const issueRes = await apiService.searchIssues({ projectKey: selectedProjectKey || defaultKey });
      setIssues(issueRes.issues || []);
      setIsLoadingIssues(false);

    } catch (err: any) {
      console.error('Error fetching Jira data:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // When selected project changes
  useEffect(() => {
    if (selectedProjectKey) {
      setIsLoadingIssues(true);
      apiService
        .searchIssues({ projectKey: selectedProjectKey })
        .then((res) => setIssues(res.issues || []))
        .catch((err) => console.error(err))
        .finally(() => setIsLoadingIssues(false));
    }
  }, [selectedProjectKey]);

  const handleSearchJql = async (jql: string) => {
    setIsLoadingIssues(true);
    try {
      const res = await apiService.searchIssues({ jql });
      setIssues(res.issues || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingIssues(false);
    }
  };

  const handleSearchTicketByKey = async (key: string) => {
    setIsLoadingIssues(true);
    try {
      const issue = await apiService.getIssueByKey(key);
      if (issue && issue.key) {
        setSelectedIssue(issue);
      } else {
        alert(`No se encontró información para el ticket '${key}'.`);
      }
    } catch (err: any) {
      const detail = err.response?.data?.message || err.message || `No se pudo consultar el ticket '${key}'`;
      alert(`Error al consultar ticket '${key}':\n${detail}`);
    } finally {
      setIsLoadingIssues(false);
    }
  };

  const handleSelectProjectFromCard = (key: string) => {
    setSelectedProjectKey(key);
    setActiveTab('issues');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      
      {/* App Header */}
      <Header
        connectionStatus={connectionStatus}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onRefresh={loadData}
        isRefreshing={isRefreshing}
        onSearchTicketByKey={handleSearchTicketByKey}
      />

      {/* Main Container */}
      <main style={{ maxWidth: '1400px', width: '100%', margin: '0 auto', padding: '0 28px 40px 28px', flex: 1 }}>
        
        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-color)', marginBottom: '24px' }}>
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
          >
            <LayoutDashboard size={18} />
            <span>Dashboard Resumen</span>
          </button>

          <button
            onClick={() => setActiveTab('projects')}
            className={`tab-btn ${activeTab === 'projects' ? 'active' : ''}`}
          >
            <FolderKanban size={18} />
            <span>Proyectos Galeno ({projects.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('issues')}
            className={`tab-btn ${activeTab === 'issues' ? 'active' : ''}`}
          >
            <Ticket size={18} />
            <span>Tablero de Tickets {selectedProjectKey ? `[${selectedProjectKey}]` : ''}</span>
          </button>

          <button
            onClick={() => setActiveTab('release')}
            className={`tab-btn ${activeTab === 'release' ? 'active' : ''}`}
          >
            <FileText size={18} />
            <span>Generar Release</span>
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'dashboard' && (
          <MetricsDashboard
            projects={projects}
            issues={issues}
            onSelectProjectKey={handleSelectProjectFromCard}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectList
            projects={projects}
            onSelectProjectKey={handleSelectProjectFromCard}
            isLoading={isLoadingProjects}
          />
        )}

        {activeTab === 'issues' && (
          <IssueBoard
            issues={issues}
            projects={projects}
            selectedProjectKey={selectedProjectKey}
            onSelectProjectKey={setSelectedProjectKey}
            onSelectIssue={setSelectedIssue}
            isLoading={isLoadingIssues}
            onSearchJql={handleSearchJql}
          />
        )}

        {activeTab === 'release' && <ReleaseGenerator />}

      </main>

      {/* Footer */}
      <footer style={{
        padding: '20px 28px',
        textAlign: 'center',
        fontSize: '0.8rem',
        color: 'var(--text-muted)',
        borderTop: '1px solid var(--border-color)',
        background: 'rgba(11, 15, 25, 0.9)'
      }}>
        Jira Galeno Portal &copy; {new Date().getFullYear()} — Arquitectura Fullstack NestJS + React
      </footer>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onCredentialsUpdated={loadData}
      />

      {/* Issue Detail Modal */}
      <IssueDetailModal
        issue={selectedIssue}
        onClose={() => setSelectedIssue(null)}
      />

    </div>
  );
};
export default App;
