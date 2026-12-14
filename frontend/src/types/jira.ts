export type JiraInstanceType = 'cloud' | 'server';

export interface JiraCredentials {
  jiraHost: string;
  jiraType: JiraInstanceType;
  jiraEmail: string;
  jiraToken: string;
}

export interface ConnectionStatus {
  success: boolean;
  isMockMode?: boolean;
  message: string;
  user?: {
    displayName: string;
    emailAddress?: string;
    avatarUrl?: string;
    timeZone?: string;
  };
  host?: string;
  statusCode?: number;
}

export interface JiraProject {
  id: string;
  key: string;
  name: string;
  projectTypeKey?: string;
  style?: string;
  lead?: {
    displayName: string;
    avatarUrl?: string;
  };
  projectCategory?: {
    name: string;
  };
  description?: string;
  avatarUrls?: {
    '48x48'?: string;
  };
  _warning?: string;
}

export interface JiraIssue {
  id: string;
  key: string;
  fields: {
    summary: string;
    status: {
      name: string;
      statusCategory?: {
        name: string;
        colorName?: string;
      };
    };
    priority?: {
      name: string;
      iconUrl?: string;
    };
    issuetype?: {
      name: string;
      iconUrl?: string;
    };
    assignee?: {
      displayName: string;
      emailAddress?: string;
      avatarUrls?: {
        '48x48'?: string;
      };
    };
    reporter?: {
      displayName: string;
    };
    created: string;
    updated: string;
    components?: Array<{ name: string }>;
    description?: string | any;
  };
}

export interface SearchIssuesResponse {
  startAt: number;
  maxResults: number;
  total: number;
  issues: JiraIssue[];
}

export interface ReleaseRequestPayload {
  releaseKey: string;
  version?: string;
  releaseDate?: string;
  extraJql?: string;
  includedIssueKeys?: string[];
}

export interface ReleaseSummaryRow {
  issueType: string;
  count: number;
  status: string;
}

export interface ReleaseIssueItem {
  key: string;
  summary: string;
  status: string;
  priority: string;
  issueType: string;
  assigneeName: string;
  assigneeEmail: string;
}

export interface ReleaseTypeGroup {
  issueType: string;
  issues: ReleaseIssueItem[];
}

export interface ReleaseParticipant {
  displayName: string;
  emailAddress: string;
}

export interface ReleasePreview {
  releaseKey: string;
  releaseSummary: string;
  projectKey: string;
  aplicacion: string;
  version: string;
  fecha_liberacion: string;
  fecha_generacion: string;
  release_jira: string;
  total_issues: number;
  summaryRows: ReleaseSummaryRow[];
  typeGroups: ReleaseTypeGroup[];
  participants: ReleaseParticipant[];
  issues: ReleaseIssueItem[];
  availableVersions: Array<{ id: string; name: string; releaseDate?: string; released?: boolean }>;
}
