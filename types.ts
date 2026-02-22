
export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface QuestionPart {
  pageNumber: number; // 1-based
  box: BoundingBox;
}

export interface QuestionRange {
  id: string;
  title: string;
  parts: QuestionPart[];
  status: 'pending' | 'processing' | 'completed' | 'error';
  blob?: Blob;
}

export interface SplitResult {
  questionNumber: string;
  parts: QuestionPart[];
  reasoning: string;
}

export enum AppStatus {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  ANALYZING = 'ANALYZING',
  SPLITTING = 'SPLITTING',
  READY = 'READY',
  ERROR = 'ERROR'
}
