
import { PDFDocument } from 'pdf-lib';
import { QuestionPart } from '../types';

/**
 * Converts a PDF file into an array of base64 image strings, one per page.
 */
export const pdfToImages = async (file: File): Promise<string[]> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await (window as any).pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const images: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    if (!context) continue;

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport }).promise;
    images.push(canvas.toDataURL('image/png'));
  }

  return images;
};

/**
 * Extracts specific regions of content from a PDF and returns a new PDF Blob.
 * Enforces a standard width (almost full page) to prevent text truncation,
 * while allowing AI to determine vertical start and end points.
 */
export const extractQuestionContent = async (originalPdfBuffer: ArrayBuffer, parts: QuestionPart[]): Promise<Blob> => {
  const originalPdf = await PDFDocument.load(originalPdfBuffer);
  const newPdf = await PDFDocument.create();
  
  // Vertical padding in normalized units (0-1000)
  const VERTICAL_PADDING = 25;
  // Standard horizontal bounds to ensure A4-like width and no text truncation
  const STANDARD_X_MIN = 20; // 2% margin from left
  const STANDARD_X_MAX = 980; // 2% margin from right

  for (const part of parts) {
    const pageIndex = part.pageNumber - 1;
    // Copy the specific page
    const [copiedPage] = await newPdf.copyPages(originalPdf, [pageIndex]);
    
    const { width, height } = copiedPage.getSize();
    let { ymin, ymax } = part.box;

    // Apply safety padding to vertical coordinates
    ymin = Math.max(0, ymin - VERTICAL_PADDING);
    ymax = Math.min(1000, ymax + VERTICAL_PADDING);

    // Use fixed horizontal bounds for consistency and to avoid truncation
    const xmin = STANDARD_X_MIN;
    const xmax = STANDARD_X_MAX;

    // Convert normalized [0-1000] to PDF points
    // Gemini: (0,0) is TOP-LEFT. PDF: (0,0) is BOTTOM-LEFT.
    const left = (xmin / 1000) * width;
    const right = (xmax / 1000) * width;
    const top = height - (ymin / 1000) * height;
    const bottom = height - (ymax / 1000) * height;

    const cropWidth = Math.max(1, right - left);
    const cropHeight = Math.max(1, top - bottom);

    // Apply the crop box to the page
    // setCropBox arguments: (x, y, width, height) where (x,y) is bottom-left
    copiedPage.setCropBox(left, bottom, cropWidth, cropHeight);
    
    newPdf.addPage(copiedPage);
  }

  const pdfBytes = await newPdf.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
};
