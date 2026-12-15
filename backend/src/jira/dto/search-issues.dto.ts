import { IsString, IsOptional, IsNumber } from 'class-validator';

export class SearchIssuesDto {
  @IsString()
  @IsOptional()
  jql?: string;

  @IsString()
  @IsOptional()
  projectKey?: string;

  @IsNumber()
  @IsOptional()
  maxResults?: number;

  @IsNumber()
  @IsOptional()
  startAt?: number;

  @IsString()
  @IsOptional()
  nextPageToken?: string;
}
