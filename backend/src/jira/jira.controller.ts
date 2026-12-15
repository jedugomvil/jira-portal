import { Controller, Get, Post, Body, Query, Param, Headers, Res } from '@nestjs/common';
import { Response } from 'express';
import { JiraService } from './jira.service';
import { ReleaseService } from './release.service';
import { JiraCredentialsDto } from './dto/jira-credentials.dto';
import { SearchIssuesDto } from './dto/search-issues.dto';
import { ReleaseRequestDto } from './dto/release-request.dto';

@Controller('api/jira')
export class JiraController {
  constructor(
    private readonly jiraService: JiraService,
    private readonly releaseService: ReleaseService,
  ) {}

  @Post('test-connection')
  async testConnection(
    @Body() credentials: JiraCredentialsDto,
    @Headers() headers: Record<string, any>,
  ) {
    return this.jiraService.testConnection(credentials, headers);
  }

  @Get('projects')
  async getProjects(@Headers() headers: Record<string, any>) {
    return this.jiraService.getProjects(headers);
  }

  @Get('projects/:key')
  async getProjectByKey(
    @Param('key') key: string,
    @Headers() headers: Record<string, any>,
  ) {
    return this.jiraService.getProjectByKey(key, headers);
  }

  @Get('projects/:key/versions')
  async getProjectVersions(
    @Param('key') key: string,
    @Headers() headers: Record<string, any>,
  ) {
    return this.jiraService.getProjectVersions(key, headers);
  }

  @Post('release/preview')
  async previewRelease(
    @Body() dto: ReleaseRequestDto,
    @Headers() headers: Record<string, any>,
  ) {
    return this.releaseService.buildReleasePreview(dto, headers);
  }

  @Post('release/export')
  async exportRelease(
    @Body() dto: ReleaseRequestDto,
    @Headers() headers: Record<string, any>,
    @Res() res: Response,
    @Query('format') format?: string,
  ) {
    if (format === 'pdf') {
      const pdf = await this.releaseService.generateReleasePdf(dto, headers);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${pdf.filename}"`,
        'Content-Length': pdf.buffer.length,
      });
      res.send(pdf.buffer);
      return;
    }
    const { buffer, filename } = await this.releaseService.generateReleaseDocx(dto, headers);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }

  @Get('issues')
  async searchIssues(
    @Query('jql') jql: string,
    @Query('projectKey') projectKey: string,
    @Query('maxResults') maxResults: number,
    @Query('startAt') startAt: number,
    @Query('nextPageToken') nextPageToken: string,
    @Headers() headers: Record<string, any>,
  ) {
    const dto: SearchIssuesDto = {
      nextPageToken,
      jql,
      projectKey,
      maxResults: maxResults ? Number(maxResults) : 50,
      startAt: startAt ? Number(startAt) : 0,
    };
    return this.jiraService.searchIssues(dto, headers);
  }

  @Get('issues/:issueIdOrKey')
  async getIssueByKey(
    @Param('issueIdOrKey') issueIdOrKey: string,
    @Headers() headers: Record<string, any>,
  ) {
    return this.jiraService.getIssueByKey(issueIdOrKey, headers);
  }
}
