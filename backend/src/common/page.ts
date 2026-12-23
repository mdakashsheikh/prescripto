import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export const PAGE_SIZE = 20;

export class PageQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page: number = 1;
}

export interface Page<T> {
  items: T[];
  page: number;
  pages: number;
  total: number;
}
