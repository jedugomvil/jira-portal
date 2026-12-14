import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { JiraController } from './jira.controller';
import { JiraService } from './jira.service';
import { ReleaseService } from './release.service';

@Module({
  imports: [HttpModule, ConfigModule],
  controllers: [JiraController],
  providers: [JiraService, ReleaseService],
  exports: [JiraService, ReleaseService],
})
export class JiraModule {}
