import { IsString, IsOptional, IsArray } from 'class-validator';

export class ReleaseRequestDto {
  @IsString()
  releaseKey: string;

  @IsString()
  @IsOptional()
  version?: string;

  @IsString()
  @IsOptional()
  releaseDate?: string;

  @IsString()
  @IsOptional()
  extraJql?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  includedIssueKeys?: string[];
}
