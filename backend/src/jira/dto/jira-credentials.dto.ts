import { IsString, IsOptional, IsEnum } from 'class-validator';

export enum JiraType {
  CLOUD = 'cloud',
  SERVER = 'server',
}

export class JiraCredentialsDto {
  @IsString()
  @IsOptional()
  jiraHost?: string;

  @IsEnum(JiraType)
  @IsOptional()
  jiraType?: JiraType;

  @IsString()
  @IsOptional()
  jiraEmail?: string;

  @IsString()
  @IsOptional()
  jiraToken?: string;
}
