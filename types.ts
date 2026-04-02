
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

export interface OCRWord {
  text: string;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
}

export interface OCRPage {
  words: OCRWord[];
  width: number;
  height: number;
}

export interface PDFPageImage {
  dataUrl: string;
  width: number;
  height: number;
}

export enum AppStatus {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  ANALYZING = 'ANALYZING',
  OCR = 'OCR',
  SPLITTING = 'SPLITTING',
  READY = 'READY',
  ERROR = 'ERROR'
}
