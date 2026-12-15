import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { JiraCredentialsDto, JiraType } from './dto/jira-credentials.dto';
import { SearchIssuesDto } from './dto/search-issues.dto';

export interface JiraResolvedConfig {
  host: string;
  type: JiraType;
  email: string;
  token: string;
}

@Injectable()
export class JiraService {
  private readonly logger = new Logger(JiraService.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  private resolveConfig(credentials?: JiraCredentialsDto, reqHeaders?: Record<string, any>): JiraResolvedConfig {
    const host =
      credentials?.jiraHost ||
      reqHeaders?.['x-jira-url'] ||
      process.env.JIRA_HOST ||
      this.configService.get<string>('JIRA_HOST') ||
      'https://galeno.atlassian.net';

    const type = (credentials?.jiraType ||
      reqHeaders?.['x-jira-type'] ||
      process.env.JIRA_TYPE ||
      this.configService.get<string>('JIRA_TYPE') ||
      'cloud') as JiraType;

    const email =
      credentials?.jiraEmail ||
      reqHeaders?.['x-jira-email'] ||
      process.env.JIRA_EMAIL ||
      this.configService.get<string>('JIRA_EMAIL') ||
      '';

    const token =
      credentials?.jiraToken ||
      reqHeaders?.['x-jira-token'] ||
      process.env.JIRA_API_TOKEN ||
      this.configService.get<string>('JIRA_API_TOKEN') ||
      '';

    return {
      host: (host || '').trim().replace(/\/+$/, ''),
      type,
      email: (email || '').trim(),
      token: (token || '').trim(),
    };
  }

  getHost(reqHeaders?: Record<string, any>): string {
    return this.resolveConfig(undefined, reqHeaders).host;
  }

  private isPlaceholderCredentials(cfg: JiraResolvedConfig): boolean {
    if (!cfg.token || !cfg.email) return true;
    const t = cfg.token.toLowerCase();
    const e = cfg.email.toLowerCase();
    return (
      t === '' ||
      t.includes('tu_jira_api_token') ||
      t.includes('placeholder') ||
      e.includes('tu-email') ||
      e === ''
    );
  }

  private buildAuthHeader(cfg: JiraResolvedConfig): string {
    if (cfg.type === JiraType.CLOUD) {
      const authStr = `${cfg.email}:${cfg.token}`;
      return `Basic ${Buffer.from(authStr).toString('base64')}`;
    } else {
      // Server/Data Center: Token bearer or Basic
      if (cfg.token.startsWith('Bearer ')) {
        return cfg.token;
      }
      if (cfg.email && cfg.token) {
        return `Basic ${Buffer.from(`${cfg.email}:${cfg.token}`).toString('base64')}`;
      }
      return `Bearer ${cfg.token}`;
    }
  }

  private buildRequestConfig(cfg: JiraResolvedConfig) {
    const authHeader = this.buildAuthHeader(cfg);
    return {
      baseURL: cfg.host,
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      timeout: 12000,
    };
  }

  async testConnection(credentials?: JiraCredentialsDto, reqHeaders?: any): Promise<any> {
    const cfg = this.resolveConfig(credentials, reqHeaders);

    if (this.isPlaceholderCredentials(cfg)) {
      return {
        success: false,
        isMockMode: true,
        message: 'Credenciales de prueba / por defecto detectadas. Por favor ingresa tus credenciales reales en la pestaña Configuración.',
        user: {
          displayName: 'Usuario Demo Galeno',
          emailAddress: 'demo@galeno.com.ar',
          active: true,
        },
      };
    }

    try {
      const axiosConfig = this.buildRequestConfig(cfg);
      const apiVer = cfg.type === JiraType.CLOUD ? '3' : '2';
      const response = await firstValueFrom(
        this.httpService.get(`/rest/api/${apiVer}/myself`, axiosConfig),
      );

      return {
        success: true,
        isMockMode: false,
        message: '¡Conexión exitosa con el servidor de Jira Galeno!',
        user: {
          displayName: response.data.displayName || response.data.name,
          emailAddress: response.data.emailAddress,
          avatarUrl: response.data.avatarUrls?.['48x48'] || response.data.avatarUrl,
          timeZone: response.data.timeZone,
        },
        host: cfg.host,
      };
    } catch (error: any) {
      this.logger.error(`Error testing connection: ${error.message}`);
      const status = error.response?.status || 401;
      const detail = error.response?.data?.errorMessages?.join(', ') || error.message;
      return {
        success: false,
        isMockMode: false,
        statusCode: status,
        message: `Fallo de autenticación en Jira (${status}): ${detail}`,
      };
    }
  }

  async getProjects(reqHeaders?: any): Promise<any> {
    const cfg = this.resolveConfig(undefined, reqHeaders);

    if (this.isPlaceholderCredentials(cfg)) {
      this.logger.warn('Returning mock Galeno projects due to default credentials');
      return this.getMockProjects();
    }

    try {
      const axiosConfig = this.buildRequestConfig(cfg);
      const apiVer = cfg.type === JiraType.CLOUD ? '3' : '2';
      const response = await firstValueFrom(
        this.httpService.get(`/rest/api/${apiVer}/project`, axiosConfig),
      );
      return response.data;
    } catch (error: any) {
      const status = error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR;
      const detail = error.response?.data?.errorMessages?.join(', ') || error.response?.data?.message || error.message;
      this.logger.error(`Failed to fetch Jira projects (${status}): ${detail}`);
      throw new HttpException(
        {
          statusCode: status,
          message: `Error al consultar los proyectos en Jira (${status}): ${detail}`,
          host: cfg.host,
        },
        status,
      );
    }
  }

  async getProjectByKey(key: string, reqHeaders?: any): Promise<any> {
    const cfg = this.resolveConfig(undefined, reqHeaders);

    if (this.isPlaceholderCredentials(cfg)) {
      const projects = this.getMockProjects();
      const found = projects.find((p) => p.key.toUpperCase() === key.toUpperCase());
      if (found) return found;
      throw new HttpException(
        {
          statusCode: HttpStatus.NOT_FOUND,
          message: `El proyecto '${key}' no existe en la demostración. Configura tus credenciales reales para acceder a Jira.`,
        },
        HttpStatus.NOT_FOUND,
      );
    }

    try {
      const axiosConfig = this.buildRequestConfig(cfg);
      const apiVer = cfg.type === JiraType.CLOUD ? '3' : '2';
      const response = await firstValueFrom(
        this.httpService.get(`/rest/api/${apiVer}/project/${key}`, axiosConfig),
      );
      return response.data;
    } catch (error: any) {
      const status = error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR;
      const detail = error.response?.data?.errorMessages?.join(', ') || error.response?.data?.message || error.message;
      this.logger.error(`Failed to fetch project ${key} (${status}): ${detail}`);
      throw new HttpException(
        {
          statusCode: status,
          message: `Error al consultar el proyecto '${key}' en Jira (${status}): ${detail}`,
          host: cfg.host,
        },
        status,
      );
    }
  }

  async searchIssues(dto: SearchIssuesDto, reqHeaders?: any): Promise<any> {
    const cfg = this.resolveConfig(undefined, reqHeaders);

    if (this.isPlaceholderCredentials(cfg)) {
      return this.getMockIssues(dto.projectKey || 'GAL', dto.jql);
    }

    try {
      const axiosConfig = this.buildRequestConfig(cfg);
      const apiVer = cfg.type === JiraType.CLOUD ? '3' : '2';
      let jqlQuery = dto.jql || '';
      if (dto.projectKey && !jqlQuery.includes('project')) {
        jqlQuery = `project = "${dto.projectKey}" ${jqlQuery ? 'AND ' + jqlQuery : 'ORDER BY created DESC'}`;
      } else if (!jqlQuery) {
        jqlQuery = 'ORDER BY created DESC';
      }

      const params = {
        jql: jqlQuery,
        maxResults: dto.maxResults || 50,
        startAt: dto.startAt || 0,
        fields: [
          'summary',
          'status',
          'priority',
          'assignee',
          'reporter',
          'created',
          'updated',
          'issuetype',
          'components',
          'labels',
        ],
      };

      if (cfg.type === JiraType.CLOUD) {
        // /rest/api/3/search fue eliminado (CHANGE-2046): se usa search/jql con paginación por token.
        const body: Record<string, any> = {
          jql: params.jql,
          fields: params.fields,
          maxResults: params.maxResults,
        };
        if (dto.nextPageToken) {
          body.nextPageToken = dto.nextPageToken;
        }
        const response = await firstValueFrom(
          this.httpService.post('/rest/api/3/search/jql', body, axiosConfig),
        );
        return response.data;
      }

      const response = await firstValueFrom(
        this.httpService.get(`/rest/api/${apiVer}/search`, {
          ...axiosConfig,
          params,
        }),
      );
      return response.data;
    } catch (error: any) {
      const status = error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR;
      const detail = error.response?.data?.errorMessages?.join(', ') || error.response?.data?.message || error.message;
      this.logger.error(`Failed to search issues (${status}): ${detail}`);
      throw new HttpException(
        {
          statusCode: status,
          message: `Error al buscar tickets en Jira (${status}): ${detail}`,
          host: cfg.host,
        },
        status,
      );
    }
  }

  async getProjectVersions(key: string, reqHeaders?: any): Promise<any[]> {
    const cfg = this.resolveConfig(undefined, reqHeaders);

    if (this.isPlaceholderCredentials(cfg)) {
      return [
        {
          id: '1001',
          name: 'v1.4.0',
          released: false,
          releaseDate: '2026-12-15',
        },
      ];
    }

    try {
      const axiosConfig = this.buildRequestConfig(cfg);
      const apiVer = cfg.type === JiraType.CLOUD ? '3' : '2';
      const response = await firstValueFrom(
        this.httpService.get(`/rest/api/${apiVer}/project/${key}/versions`, axiosConfig),
      );
      return Array.isArray(response.data) ? response.data : [];
    } catch (error: any) {
      const status = error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR;
      const detail = error.response?.data?.errorMessages?.join(', ') || error.response?.data?.message || error.message;
      this.logger.warn(`Failed to fetch versions for project ${key} (${status}): ${detail}`);
      return [];
    }
  }

  async searchIssuesByJql(jql: string, fields: string[], reqHeaders?: any): Promise<any[]> {
    const cfg = this.resolveConfig(undefined, reqHeaders);

    if (this.isPlaceholderCredentials(cfg)) {
      const projectMatch = jql.match(/project\s*=\s*"?([A-Za-z0-9_-]+)"?/i);
      const projectKey = projectMatch ? projectMatch[1] : 'GAL';
      const mock = this.getMockIssues(projectKey, '');
      const keyMatches = [...jql.matchAll(/([A-Z]+-\d+)/g)].map((m) => m[1].toUpperCase());
      if (keyMatches.length > 0 && jql.toLowerCase().includes('key in')) {
        return mock.issues.filter((i) => keyMatches.includes(i.key.toUpperCase()));
      }
      if (jql.toLowerCase().includes('parent =')) {
        return [];
      }
      return mock.issues;
    }

    const axiosConfig = this.buildRequestConfig(cfg);
    const allIssues: any[] = [];

    try {
      if (cfg.type === JiraType.CLOUD) {
        let nextPageToken: string | undefined = undefined;
        do {
          const body: Record<string, any> = {
            jql,
            fields,
            maxResults: 100,
          };
          if (nextPageToken) {
            body.nextPageToken = nextPageToken;
          }
          const response = await firstValueFrom(
            this.httpService.post('/rest/api/3/search/jql', body, axiosConfig),
          );
          const batch = response.data?.issues || [];
          allIssues.push(...batch);
          nextPageToken = response.data?.nextPageToken;
          if (!nextPageToken || batch.length === 0) {
            break;
          }
        } while (true);
      } else {
        let startAt = 0;
        const maxResults = 100;
        while (true) {
          const response = await firstValueFrom(
            this.httpService.get('/rest/api/2/search', {
              ...axiosConfig,
              params: { jql, fields: fields.join(','), startAt, maxResults },
            }),
          );
          const batch = response.data?.issues || [];
          allIssues.push(...batch);
          const total = response.data?.total ?? allIssues.length;
          startAt += batch.length;
          if (batch.length === 0 || allIssues.length >= total) {
            break;
          }
        }
      }

      return allIssues;
    } catch (error: any) {
      const status = error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR;
      const detail = error.response?.data?.errorMessages?.join(', ') || error.response?.data?.message || error.message;
      this.logger.error(`Failed JQL search (${status}): ${detail}`);
      throw new HttpException(
        {
          statusCode: status,
          message: `Error al consultar tickets en Jira (${status}): ${detail}`,
          host: cfg.host,
        },
        status,
      );
    }
  }

  async getIssueByKey(issueIdOrKey: string, reqHeaders?: any): Promise<any> {
    const cfg = this.resolveConfig(undefined, reqHeaders);

    if (this.isPlaceholderCredentials(cfg)) {
      const projectKey = issueIdOrKey.includes('-') ? issueIdOrKey.split('-')[0] : 'GAL';
      const mockIssues = this.getMockIssues(projectKey).issues;
      const found = mockIssues.find(
        (i) => i.key.toUpperCase() === issueIdOrKey.toUpperCase() || i.id === issueIdOrKey,
      );

      if (found) {
        return found;
      }

      throw new HttpException(
        {
          statusCode: HttpStatus.UNAUTHORIZED,
          message: `No se han configurado credenciales reales de Jira Galeno. Para consultar la incidencia real '${issueIdOrKey}', por favor ingresa tu Email y API Token en la opción Configuración de la web o en backend/.env`,
          isMockMode: true,
        },
        HttpStatus.UNAUTHORIZED,
      );
    }

    try {
      const axiosConfig = this.buildRequestConfig(cfg);
      const apiVer = cfg.type === JiraType.CLOUD ? '3' : '2';
      const response = await firstValueFrom(
        this.httpService.get(`/rest/api/${apiVer}/issue/${issueIdOrKey}`, axiosConfig),
      );
      return response.data;
    } catch (error: any) {
      const status = error.response?.status || HttpStatus.INTERNAL_SERVER_ERROR;
      const detail = error.response?.data?.errorMessages?.join(', ') || error.response?.data?.message || error.message;
      this.logger.error(`Failed to fetch issue ${issueIdOrKey} from Jira (${status}): ${detail}`);

      throw new HttpException(
        {
          statusCode: status,
          message: `Error al consultar el ticket '${issueIdOrKey}' en Jira (${status}): ${detail}`,
          host: cfg.host,
        },
        status,
      );
    }
  }

  // --- GALENO MOCK DATA DEMO PROVIDER ---
  private getMockProjects() {
    return [
      {
        id: '10001',
        key: 'GAL',
        name: 'Galeno Portal Web',
        projectTypeKey: 'software',
        style: 'classic',
        lead: { displayName: 'Carlos Mendoza', avatarUrl: '' },
        projectCategory: { name: 'Portal Afiliados' },
        description: 'Plataforma web principal de trámites, cartilla médica y autorizaciones.',
      },
      {
        id: '10002',
        key: 'MOB',
        name: 'Mobile Prepaga Galeno',
        projectTypeKey: 'software',
        style: 'next-gen',
        lead: { displayName: 'Sofia Ramirez', avatarUrl: '' },
        projectCategory: { name: 'Aplicaciones Móviles' },
        description: 'App Android / iOS para credencial digital, guardias y seguimiento de recetas.',
      },
      {
        id: '10003',
        key: 'AMB',
        name: 'Ambulatorio Java Services',
        projectTypeKey: 'software',
        style: 'classic',
        lead: { displayName: 'Mariano Rossi', avatarUrl: '' },
        projectCategory: { name: 'Microservicios Backend' },
        description: 'API de gestión de turnos ambulatorios y liquidación sanatorial.',
      },
      {
        id: '10004',
        key: 'FAC',
        name: 'Facturación Electrónica & Cuotas',
        projectTypeKey: 'software',
        style: 'classic',
        lead: { displayName: 'Lucia Gomez', avatarUrl: '' },
        projectCategory: { name: 'Finanzas & Cobranzas' },
        description: 'Integración con AFIP, cobro recurrente de cuotas de planes de salud.',
      },
      {
        id: '10005',
        key: 'SAN',
        name: 'Portal Sanatorios & Guardias',
        projectTypeKey: 'software',
        style: 'classic',
        lead: { displayName: 'Esteban Martinez', avatarUrl: '' },
        projectCategory: { name: 'Infraestructura Sanatorial' },
        description: 'Sistema de admisiones y gestión de camas de Sanatorios Trinidad.',
      },
    ];
  }

  private getMockIssues(projectKey: string, jql?: string) {
    const allMockIssues = [
      {
        id: '2000',
        key: `${projectKey}-100`,
        fields: {
          summary: 'Release v1.4.0 - Pase a Producción',
          status: { name: 'En Progreso', statusCategory: { name: 'In Progress', colorName: 'yellow' } },
          priority: { name: 'Alta', iconUrl: '' },
          issuetype: { name: 'Release', iconUrl: '' },
          assignee: { displayName: 'Carlos Mendoza', emailAddress: 'cmendoza@epidata.net' },
          reporter: { displayName: 'Carlos Mendoza' },
          created: '2026-09-15T10:00:00.000Z',
          updated: '2026-09-16T10:00:00.000Z',
          duedate: '2026-12-15',
          fixVersions: [{ id: '1001', name: 'v1.4.0', releaseDate: '2026-12-15' }],
          components: [{ name: 'Release Management' }],
          issuelinks: [
            { outwardIssue: { key: `${projectKey}-101` } },
            { outwardIssue: { key: `${projectKey}-102` } },
            { outwardIssue: { key: `${projectKey}-103` } },
            { outwardIssue: { key: `${projectKey}-104` } },
          ],
        },
      },
      {
        id: '2001',
        key: `${projectKey}-101`,
        fields: {
          summary: 'Integración con la API de Credencial Digital V2',
          status: { name: 'Finalizado', statusCategory: { name: 'Done', colorName: 'green' } },
          priority: { name: 'Alta', iconUrl: '' },
          issuetype: { name: 'Task', iconUrl: '' },
          assignee: { displayName: 'Juan Pérez', emailAddress: 'jperez@epidata.net' },
          reporter: { displayName: 'Carlos Mendoza' },
          created: '2026-09-10T14:20:00.000Z',
          updated: '2026-09-14T09:15:00.000Z',
          components: [{ name: 'Backend API' }],
        },
      },
      {
        id: '2002',
        key: `${projectKey}-102`,
        fields: {
          summary: 'Optimización de consulta SQL en módulo de Liquidaciones Sanatoriales',
          status: { name: 'Finalizado', statusCategory: { name: 'Done', colorName: 'green' } },
          priority: { name: 'Crítica', iconUrl: '' },
          issuetype: { name: 'Bug', iconUrl: '' },
          assignee: { displayName: 'Mariano Rossi', emailAddress: 'mrossi@epidata.net' },
          reporter: { displayName: 'Sofia Ramirez' },
          created: '2026-09-12T11:00:00.000Z',
          updated: '2026-09-12T11:00:00.000Z',
          components: [{ name: 'Base de Datos' }, { name: 'Liquidaciones' }],
        },
      },
      {
        id: '2003',
        key: `${projectKey}-103`,
        fields: {
          summary: 'Implementar autenticación biológica (FaceID / TouchID) en App Móvil',
          status: { name: 'Finalizado', statusCategory: { name: 'Done', colorName: 'green' } },
          priority: { name: 'Media', iconUrl: '' },
          issuetype: { name: 'Story', iconUrl: '' },
          assignee: { displayName: 'Sofia Ramirez', emailAddress: 'sramirez@epidata.net' },
          reporter: { displayName: 'Esteban Martinez' },
          created: '2026-09-08T16:45:00.000Z',
          updated: '2026-09-15T10:30:00.000Z',
          components: [{ name: 'App Móvil' }],
        },
      },
      {
        id: '2004',
        key: `${projectKey}-104`,
        fields: {
          summary: 'Actualización de certificados SSL y endpoints de AFIP Facturación',
          status: { name: 'Finalizado', statusCategory: { name: 'Done', colorName: 'green' } },
          priority: { name: 'Alta', iconUrl: '' },
          issuetype: { name: 'Task', iconUrl: '' },
          assignee: { displayName: 'Lucia Gomez', emailAddress: 'lgomez@epidata.net' },
          reporter: { displayName: 'Carlos Mendoza' },
          created: '2026-09-01T08:00:00.000Z',
          updated: '2026-09-05T17:00:00.000Z',
          components: [],
        },
      },
      {
        id: '2005',
        key: `${projectKey}-105`,
        fields: {
          summary: 'Migración de microservicio de Turnos a Java 21 y Spring Boot 3',
          status: { name: 'En Progreso', statusCategory: { name: 'In Progress', colorName: 'yellow' } },
          priority: { name: 'Alta', iconUrl: '' },
          issuetype: { name: 'Improvement', iconUrl: '' },
          assignee: { displayName: 'Mariano Rossi', emailAddress: 'mrossi@epidata.net' },
          reporter: { displayName: 'Mariano Rossi' },
          created: '2026-09-14T10:00:00.000Z',
          updated: '2026-09-15T15:20:00.000Z',
        },
      },
    ];

    let filtered = allMockIssues;
    if (jql && jql.trim().length > 0) {
      const q = jql.toLowerCase();
      filtered = allMockIssues.filter(
        (issue) =>
          issue.fields.summary.toLowerCase().includes(q) ||
          issue.key.toLowerCase().includes(q) ||
          issue.fields.status.name.toLowerCase().includes(q),
      );
    }

    return {
      startAt: 0,
      maxResults: 50,
      total: filtered.length,
      issues: filtered,
    };
  }
}
