/** A source document uploaded to the platform; only its extracted text is kept. */
export interface BankDocument {
  id: string;
  name: string;
  chars: number;
  uploadedAt: string;
}

export interface BankQuestion {
  id: string;
  question: string;
  expectedAnswer: string;
  /** Sentence quoted verbatim from the source document that supports the answer. */
  evidence: string;
  /** Words or numbers a correct answer has to contain. */
  keywords: string[];
  documentId?: string;
  documentName?: string;
  origin: 'generated' | 'manual';
  /** False until a person confirms or edits a generated question. */
  reviewed: boolean;
  /** Disabled questions stay in the bank but are left out of runs. */
  enabled: boolean;
  createdAt: string;
}

export interface BankGeneration {
  status: 'running' | 'done' | 'failed';
  /** Document chunks to draw questions from, and how many are finished. */
  total: number;
  done: number;
  added: number;
  /** Questions the model produced that failed the quality check or were duplicates. */
  discarded: number;
  error?: string;
  startedAt: string;
  endedAt?: string;
}

/** One bank per knowledge base, so it survives re-analyzing the project. */
export interface QuestionBank {
  knowledgeBaseId: string;
  documents: BankDocument[];
  questions: BankQuestion[];
  generation?: BankGeneration;
  updatedAt: string;
}
