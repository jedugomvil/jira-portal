import axios from 'axios';
import {
  JiraCredentials,
  ConnectionStatus,
  JiraProject,
  SearchIssuesResponse,
  JiraIssue,
  ReleaseRequestPayload,
  ReleasePreview,
} from '../types/jira';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/jira`,
  timeout: 15000,
});

// Load credentials from localStorage
export const getStoredCredentials = (): JiraCredentials => {
  const saved = localStorage.getItem('jira_portal_credentials');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // Fallback defaults
    }
  }
  return {
    jiraHost: 'https://galeno.atlassian.net',
    jiraType: 'cloud',
    jiraEmail: '',
    jiraToken: '',
  };
};

export const saveCredentialsToStorage = (creds: JiraCredentials) => {
  localStorage.setItem('jira_portal_credentials', JSON.stringify(creds));
};

// Add dynamic request headers if stored credentials exist and are non-empty
apiClient.interceptors.request.use((config) => {
  const creds = getStoredCredentials();
  if (creds.jiraHost) config.headers['x-jira-url'] = creds.jiraHost;
  if (creds.jiraType) config.headers['x-jira-type'] = creds.jiraType;
  if (creds.jiraEmail) config.headers['x-jira-email'] = creds.jiraEmail;
  if (creds.jiraToken) config.headers['x-jira-token'] = creds.jiraToken;
  return config;
});

export const apiService = {
  async testConnection(credentials?: Partial<JiraCredentials>): Promise<ConnectionStatus> {
    const creds = { ...getStoredCredentials(), ...credentials };
    const response = await apiClient.post<ConnectionStatus>('/test-connection', creds);
    return response.data;
  },

  async getProjects(): Promise<JiraProject[]> {
    const response = await apiClient.get<JiraProject[]>('/projects');
    return response.data;
  },

  async getProjectByKey(key: string): Promise<JiraProject> {
    const response = await apiClient.get<JiraProject>(`/projects/${key}`);
    return response.data;
  },

  async searchIssues(params?: {
    jql?: string;
    projectKey?: string;
    maxResults?: number;
    startAt?: number;
  }): Promise<SearchIssuesResponse> {
    const response = await apiClient.get<SearchIssuesResponse>('/issues', { params });
    return response.data;
  },

  async getIssueByKey(issueIdOrKey: string): Promise<JiraIssue> {
    const response = await apiClient.get<JiraIssue>(`/issues/${issueIdOrKey}`);
    return response.data;
  },

  async previewRelease(payload: ReleaseRequestPayload): Promise<ReleasePreview> {
    const response = await apiClient.post<ReleasePreview>('/release/preview', payload, {
      timeout: 30000,
    });
    return response.data;
  },

  async exportReleaseDocx(
    payload: ReleaseRequestPayload,
    format: 'docx' | 'pdf' = 'docx',
  ): Promise<{ blob: Blob; filename: string }> {
    const response = await apiClient.post('/release/export', payload, {
      params: format === 'pdf' ? { format: 'pdf' } : undefined,
      responseType: 'blob',
      timeout: format === 'pdf' ? 90000 : 30000,
    });
    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : `Release-${payload.releaseKey}.${format}`;
    return { blob: response.data, filename };
  },
};
