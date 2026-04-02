
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { QuestionPart, OCRPage, OCRWord, PDFPageImage } from '../types';

console.log("pdfProcessor.ts: Module loaded.");

/**
 * Converts a PDF file into an array of image data objects.
 */
export const pdfToImages = async (file: File): Promise<PDFPageImage[]> => {
  console.log("pdfProcessor: Converting PDF to images...");
  const arrayBuffer = await file.arrayBuffer();
  // Use a copy to avoid detaching the original buffer if it's reused
  const pdf = await (window as any).pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
  const images: PDFPageImage[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 }); // Higher scale for better OCR
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    
    if (!context) continue;

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport }).promise;
    images.push({
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height
    });
  }

  console.log(`pdfProcessor: Generated ${images.length} images.`);
  return images;
};

/**
 * Attempts to extract text directly from the PDF.
 * Returns OCRPage[] if text is found, otherwise returns null.
 */
export const extractTextFromPDF = async (buffer: ArrayBuffer): Promise<OCRPage[] | null> => {
  console.log("pdfProcessor: Attempting direct text extraction...");
  // Use a copy to avoid detaching the original buffer which is needed for splitting later
  const pdf = await (window as any).pdfjsLib.getDocument({ data: buffer.slice(0) }).promise;
  const ocrResults: OCRPage[] = [];
  let totalTextFound = 0;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.0 });
    const textContent = await page.getTextContent();
    
    const words: OCRWord[] = [];
    
    for (const item of textContent.items as any[]) {
      if (!item.str || item.str.trim().length === 0) continue;
      
      totalTextFound += item.str.length;
      
      // pdf.js transform: [scaleX, skewY, skewX, scaleY, x, y]
      // PDF coordinates: (0,0) is bottom-left.
      // We need to convert this to our OCR coordinate system: (0,0) is top-left.
      const tx = item.transform;
      const x = tx[4];
      const y = tx[5];
      const fontHeight = Math.abs(tx[3]);
      const width = item.width || (item.str.length * fontHeight * 0.6); // Fallback width estimation
      
      // Convert to top-left coordinates for our OCRPage structure
      // x0, y0 (top-left) to x1, y1 (bottom-right)
      words.push({
        text: item.str,
        bbox: {
          x0: x,
          y0: viewport.height - y - fontHeight,
          x1: x + width,
          y1: viewport.height - y
        }
      });
    }

    ocrResults.push({
      words,
      width: viewport.width,
      height: viewport.height
    });
  }

  // If we found a significant amount of text, consider it a text-based PDF
  if (totalTextFound > 50) {
    console.log(`pdfProcessor: Direct extraction successful. Found ${totalTextFound} characters.`);
    return ocrResults;
  }

  console.log("pdfProcessor: Direct extraction failed or insufficient text found. Falling back to OCR.");
  return null;
};

/**
 * Performs OCR on an array of images and returns OCR data per page.
 */
export const performOCR = async (images: PDFPageImage[], onProgress?: (progress: number) => void): Promise<OCRPage[]> => {
  console.log("OCR: Initializing Tesseract worker...");
  const Tesseract = (window as any).Tesseract;
  if (!Tesseract) {
    throw new Error("Tesseract.js not loaded. Please check your internet connection.");
  }
  
  const worker = await Tesseract.createWorker('eng');
  console.log("OCR: Worker initialized.");
  const ocrResults: OCRPage[] = [];

  for (let i = 0; i < images.length; i++) {
    console.log(`OCR: Starting page ${i + 1}/${images.length}...`);
    const result = await worker.recognize(images[i].dataUrl);
    const data = result.data as any;
    console.log(`OCR: Page ${i + 1} complete. Found ${data.words?.length || 0} words.`);
    
    const words: OCRWord[] = (data.words || []).map((w: any) => ({
      text: w.text,
      bbox: {
        x0: w.bbox.x0,
        y0: w.bbox.y0,
        x1: w.bbox.x1,
        y1: w.bbox.y1
      }
    }));

    ocrResults.push({
      words,
      width: images[i].width,
      height: images[i].height
    });

    if (onProgress) {
      onProgress((i + 1) / images.length);
    }
  }

  await worker.terminate();
  console.log("OCR: All pages complete.");
  return ocrResults;
};

/**
 * Extracts specific regions of content from a PDF and returns a new PDF Blob.
 * Injects OCR text invisibly to make it searchable.
 */
export const extractQuestionContent = async (
  originalPdfBuffer: ArrayBuffer, 
  parts: QuestionPart[], 
  ocrData?: OCRPage[]
): Promise<Blob> => {
  console.log(`pdfProcessor: Extracting content for ${parts.length} parts...`);
  const originalPdf = await PDFDocument.load(originalPdfBuffer);
  const newPdf = await PDFDocument.create();
  const font = await newPdf.embedFont(StandardFonts.Helvetica);
  const pageCount = originalPdf.getPageCount();
  
  // Vertical padding in normalized units (0-1000)
  const VERTICAL_PADDING = 25;
  // Standard horizontal bounds to ensure A4-like width and no text truncation
  const STANDARD_X_MIN = 20; // 2% margin from left
  const STANDARD_X_MAX = 980; // 2% margin from right

  for (const part of parts) {
    const pageIndex = part.pageNumber - 1;
    
    if (pageIndex < 0 || pageIndex >= pageCount) {
      console.warn(`pdfProcessor: Skipping invalid page index ${pageIndex} (Total pages: ${pageCount})`);
      continue;
    }

    console.log(`pdfProcessor: Copying page ${part.pageNumber}...`);
    // Copy the specific page
    const [copiedPage] = await newPdf.copyPages(originalPdf, [pageIndex]);
    
    if (!copiedPage) {
      console.warn(`pdfProcessor: Failed to copy page ${part.pageNumber}`);
      continue;
    }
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
    copiedPage.setCropBox(left, bottom, cropWidth, cropHeight);

    // Add OCR text layer if available
    if (ocrData && ocrData[pageIndex]) {
      const pageOCR = ocrData[pageIndex];
      const scaleX = width / pageOCR.width;
      const scaleY = height / pageOCR.height;

      // Calculate crop boundaries in PDF points from top
      const cropTopLimit = (ymin / 1000) * height;
      const cropBottomLimit = (ymax / 1000) * height;

      let wordsDrawn = 0;
      for (const word of pageOCR.words) {
        const wordTopY = word.bbox.y0 * scaleY;
        const wordBottomY = word.bbox.y1 * scaleY;

        // Only draw if the word is within the vertical crop range
        if (wordBottomY >= cropTopLimit - 20 && wordTopY <= cropBottomLimit + 20) {
          const wordX = word.bbox.x0 * scaleX;
          const wordY = height - wordBottomY; // Convert to bottom-left coordinate
          const wordHeight = (word.bbox.y1 - word.bbox.y0) * scaleY;
          
          // Sanitize text: remove non-ASCII characters that Helvetica can't handle
          const sanitizedText = word.text.replace(/[^\x20-\x7E]/g, ' ');
          if (sanitizedText.trim().length === 0) continue;

          try {
            copiedPage.drawText(sanitizedText, {
              x: wordX,
              y: wordY,
              size: Math.max(6, wordHeight * 0.85), // Slightly larger for better selection
              font: font,
              color: rgb(0, 0, 0),
              opacity: 0.01,
            });
            wordsDrawn++;
          } catch (e) {
            // Silently skip if drawing fails
          }
        }
      }
      console.log(`PDF: Drew ${wordsDrawn}/${pageOCR.words.length} OCR words on question part for page ${part.pageNumber}`);
    }
    
    newPdf.addPage(copiedPage);
  }

  const pdfBytes = await newPdf.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
};
