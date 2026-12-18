export type SourceType =
  | 'source_code'
  | 'configuration'
  | 'documentation'
  | 'runtime_observation'
  | 'model_inference';

export interface SourceEvidence {
  filePath: string;
  lineStart?: number;
  lineEnd?: number;
  sourceType: SourceType;
  confidence: number;
  excerpt?: string;
}

export type AICapability =
  | 'llm_application'
  | 'rag_application'
  | 'agent_application'
  | 'multi_agent_application'
  | 'developer_tool'
  | 'research_tool'
  | 'mixed_ai_application'
  | 'unknown';

export type EvaluationMode = 'dataset' | 'artifact' | 'task' | 'research';

export type ProjectInputKind = 'github' | 'local' | 'api';

export interface ProjectInput {
  kind: ProjectInputKind;
  /** GitHub URL, local path, or API base URL depending on kind. */
  value: string;
  apiConfig?: TargetConfiguration;
}

export interface TargetConfiguration {
  baseUrl: string;
  endpoint?: string;
  apiKey?: string;
  requestTemplate?: Record<string, unknown>;
  responseMapping?: Record<string, string>;
}

/** Live elpis-rag / OpenAI-compatible RAG API target. */
export interface RagTargetConfig {
  baseUrl: string;
  knowledgeBaseId: string;
  apiKey: string;
  topK?: number;
  scoreThreshold?: number;
}

/** Which knowledge base a run was evaluated against (kept on the run and its report). */
export interface RunTarget {
  baseUrl: string;
  knowledgeBaseId: string;
  /** Missing when the service could not be asked for it. */
  knowledgeBaseName?: string;
}

export type CaseExecutionKind = 'structural' | 'live_rag' | 'live_api' | 'benchmark';

export type RuntimeStatus = 'ready' | 'needs_configuration' | 'static_analysis_only';

export interface RuntimeEnvironment {
  status: RuntimeStatus;
  discovery: string[];
  missingConfiguration: string[];
  entryPoints: string[];
  sandboxAvailable: boolean;
}

export interface ProjectProfile {
  projectName: string;
  description: string;
  languages: string[];
  frameworks: string[];
  architecture: string[];
  coreModules: string[];
  aiCapabilities: AICapability[];
  models: string[];
  agents: string[];
  tools: string[];
  skills: string[];
  dataSources: string[];
  apiEndpoints: string[];
  runtimeEntry: string[];
  dependencies: string[];
  externalServices: string[];
  evaluationOpportunities: EvaluationMode[];
  evidence: SourceEvidence[];
}

export interface EvaluationPlan {
  modes: EvaluationMode[];
  dimensions: string[];
  rationale: string;
  recommendedBenchmarkIds: string[];
}

export type ReviewStatus = 'auto' | 'pending_review' | 'approved' | 'rejected';

export interface EvaluationCase {
  id: string;
  projectId: string;
  evaluationType: EvaluationMode;
  input: Record<string, unknown>;
  expectedOutput?: unknown;
  expectedArtifacts?: unknown;
  expectedEvidence?: SourceEvidence[];
  referenceData?: Record<string, unknown>;
  evaluationCriteria?: string[];
  assertions?: AssertionSpec[];
  tags: string[];
  metadata: Record<string, unknown>;
  provenance: {
    aiGenerated: boolean;
    sourceEvidence: SourceEvidence[];
    confidence: number;
    reviewStatus: ReviewStatus;
  };
}

export interface AssertionSpec {
  type:
    | 'exact_match'
    | 'regex'
    | 'json_schema'
    | 'file_exists'
    | 'line_range'
    | 'dependency'
    | 'http_status'
    | 'trace_steps'
    | 'elpis_assert';
  config: Record<string, unknown>;
}

export type EvaluationRunStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface MetricResult {
  dimension: string;
  score: number | null;
  sampleCount: number;
  confidence: number;
  status: 'ok' | 'insufficient_data' | 'not_applicable';
  details?: string;
}

export interface CaseResult {
  caseId: string;
  passed: boolean;
  skipped: boolean;
  notApplicable: boolean;
  metrics: MetricResult[];
  failureType?: string;
  failureEvidence?: unknown;
  failureReason?: string;
  verifiedFinding: boolean;
  executionKind?: CaseExecutionKind;
  /** Live run evidence (answer excerpt, retrieval ids, latency). */
  liveEvidence?: Record<string, unknown>;
}

export interface EvaluationResult {
  runId: string;
  projectId: string;
  status: EvaluationRunStatus;
  caseResults: CaseResult[];
  metrics: MetricResult[];
  overallScore: number | null;
  scoringRule: string;
  startedAt: string;
  endedAt?: string;
  error?: string;
  /** Absent on runs recorded before the target was tracked, and on runs without a RAG target. */
  target?: RunTarget;
}

export interface ReportSectionSummary {
  label: string;
  status: 'ok' | 'skipped' | 'partial' | 'failed';
  testCases: number;
  passed: number;
  failed: number;
  skipped: number;
  score: number | null;
  scoringRule: string;
  dimensions: MetricResult[];
}

export interface EvaluationReport {
  projectId: string;
  runId: string;
  target?: RunTarget;
  reportTier: 'structural_only' | 'live_quality' | 'mixed';
  overview: {
    projectName: string;
    projectType: string;
    evaluationModes: EvaluationMode[];
    status: EvaluationRunStatus;
    testCases: number;
    passed: number;
    failed: number;
    skipped: number;
    notApplicable: number;
    overallScore: number | null;
    /** RAG quality score — only live dataset cases; null if not run. */
    ragQualityScore: number | null;
    structuralScore: number | null;
  };
  sections: {
    structural: ReportSectionSummary;
    ragQuality: ReportSectionSummary;
  };
  dimensionBreakdown: MetricResult[];
  failures: Array<{
    caseId: string;
    failureType: string;
    evidence: unknown;
    analysis: string;
    verifiedFinding: boolean;
    executionKind?: CaseExecutionKind;
  }>;
  confidenceNotes: string[];
  generatedAt: string;
}

export interface EvaluationProjectMeta {
  id: string;
  name: string;
  input: ProjectInput;
  status: 'created' | 'analyzing' | 'analyzed' | 'planning' | 'ready' | 'running' | 'completed' | 'failed';
  runtime: RuntimeEnvironment;
  profile?: ProjectProfile;
  plan?: EvaluationPlan;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BenchmarkManifest {
  benchmarkId: string;
  version: string;
  description: string;
  evaluationType: EvaluationMode;
  adapter: 'repo' | 'context' | 'rag' | 'agent' | 'research' | 'generic';
  cases: EvaluationCase[];
  scoringRules: string;
  source: string;
  license: string;
}