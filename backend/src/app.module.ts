import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JiraModule } from './jira/jira.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.example'],
    }),
    JiraModule,
  ],
})
export class AppModule {}
