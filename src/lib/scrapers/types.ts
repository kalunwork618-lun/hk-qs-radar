import {
  CostIndexSeries,
  DataSourceMode,
  DepartmentCode,
  IndexSourceGroup,
  TenderItem,
} from "@/types/radar";

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

export interface AdapterExecutionOptions {
  mode: DataSourceMode;
  timeoutMs?: number;
  fetchImpl?: FetchLike;
  referenceDate?: Date;
}

export interface AdapterFetchOutcome<T> {
  items: T[];
  mode: DataSourceMode;
  ok: boolean;
  durationMs: number;
  message: string;
  endpoint: string;
}

export interface TenderSourceAdapter {
  readonly id: string;
  readonly name: string;
  readonly department: DepartmentCode;
  readonly endpoint: string;
  fetchTenders(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<TenderItem>>;
}

export interface IndexSourceAdapter {
  readonly id: string;
  readonly name: string;
  readonly sourceGroup: IndexSourceGroup;
  readonly endpoint: string;
  fetchIndices(options: AdapterExecutionOptions): Promise<AdapterFetchOutcome<CostIndexSeries>>;
}
