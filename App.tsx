
import React, { useState, useRef, useEffect } from 'react';
import { FileUp, AlertCircle, RefreshCw, Layers, Archive, Terminal } from 'lucide-react';
import JSZip from 'jszip';
import { AppStatus, QuestionRange, OCRPage, PDFPageImage } from './types';
import { pdfToImages, extractQuestionContent, performOCR, extractTextFromPDF } from './services/pdfProcessor';
import { analyzeExamBoundaries } from './services/geminiService';
import { LoadingOverlay } from './components/LoadingOverlay';
import { QuestionCard } from './components/QuestionCard';

console.log("App.tsx: Module loaded.");

const App: React.FC = () => {
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionRange[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfBufferRef = useRef<ArrayBuffer | null>(null);

  const addLog = (msg: string) => {
    console.log(msg);
    setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  useEffect(() => {
    addLog("App: Component mounted.");
  }, []);

  const processBuffer = async (buffer: ArrayBuffer, name: string) => {
    try {
      addLog(`App: Starting process for ${name}...`);
      setFileName(name);
      setError(null);
      pdfBufferRef.current = buffer;
      setStatus(AppStatus.ANALYZING);
      const blob = new Blob([buffer], { type: 'application/pdf' });
      
      addLog("App: Converting PDF to images...");
      const images = await pdfToImages(blob as any);
      addLog(`App: Generated ${images.length} images.`);
      
      addLog("App: Analyzing boundaries with Gemini...");
      const boundaries = await analyzeExamBoundaries(images.map(img => img.dataUrl));
      addLog(`App: Boundaries detected for ${boundaries.length} questions.`);
      
      setStatus(AppStatus.OCR);
      setOcrProgress(0);
      
      // Smart Skip: Try direct text extraction first
      addLog("App: Checking if PDF has selectable text...");
      let ocrData = await extractTextFromPDF(pdfBufferRef.current);
      
      if (ocrData) {
        addLog("App: Selectable text found! Skipping OCR for speed.");
        setOcrProgress(100);
      } else {
        addLog("App: No selectable text found. Starting Tesseract OCR...");
        ocrData = await performOCR(images, (progress) => {
          setOcrProgress(Math.round(progress * 100));
        });
        addLog(`App: OCR complete. Data for ${ocrData.length} pages.`);
      }
      
      setStatus(AppStatus.SPLITTING);
      addLog("App: Starting PDF splitting...");
      const splitQuestions: QuestionRange[] = [];
      for (const boundary of boundaries) {
        if (!pdfBufferRef.current) continue;
        addLog(`App: Processing question ${boundary.questionNumber}...`);
        // Use a copy of the buffer to prevent detachment issues
        const pdfBlob = await extractQuestionContent(pdfBufferRef.current.slice(0), boundary.parts, ocrData);
        splitQuestions.push({
          id: Math.random().toString(36).substring(2, 11),
          title: boundary.questionNumber,
          parts: boundary.parts,
          status: 'completed',
          blob: pdfBlob
        });
      }
      setQuestions(splitQuestions);
      setStatus(AppStatus.READY);
      addLog("App: Process complete!");
    } catch (err: any) {
      addLog(`App Error: ${err.message || String(err)}`);
      setError(err.message || "Error processing the PDF.");
      setStatus(AppStatus.ERROR);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus(AppStatus.UPLOADING);
    const buffer = await file.arrayBuffer();
    await processBuffer(buffer, file.name);
  };

  const getQuestionFileName = (q: QuestionRange) => {
    const qIndex = questions.findIndex(item => item.id === q.id);
    const suffix = `_q${qIndex + 1}`;
    const baseName = fileName ? fileName.replace(/\.[^/.]+$/, "") : "exam";
    return `${baseName}${suffix}.pdf`;
  };

  const downloadQuestion = (q: QuestionRange) => {
    if (!q.blob) return;
    const downloadName = getQuestionFileName(q);
    const url = URL.createObjectURL(q.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = async () => {
    if (questions.length === 0) return;
    try {
      const zip = new JSZip();
      questions.forEach((q) => {
        if (q.blob) zip.file(getQuestionFileName(q), q.blob);
      });
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName?.replace(/\.[^/.]+$/, "") || "exam"}_all_questions.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError("Failed to create ZIP.");
    }
  };

  const reset = () => {
    setStatus(AppStatus.IDLE);
    setQuestions([]);
    setError(null);
    setFileName(null);
    pdfBufferRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="min-h-screen flex flex-col items-center bg-slate-50 font-sans">
      <header className="w-full bg-white border-b border-slate-200 py-6 px-4 mb-8 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-600 p-2 rounded-lg text-white">
              <Layers size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Exam Splitter AI</h1>
              <p className="text-slate-500 text-sm">Precise question extraction via AI vision</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <button 
              onClick={() => setShowLogs(!showLogs)} 
              className="text-slate-400 hover:text-indigo-600 transition-colors"
              title="Show Debug Logs"
            >
              <Terminal size={20} />
            </button>
            {status !== AppStatus.IDLE && (
              <button onClick={reset} className="text-slate-500 hover:text-indigo-600 flex items-center space-x-2 text-sm font-medium transition-colors">
                <RefreshCw size={16} />
                <span>Start Over</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="w-full max-w-4xl px-4 flex-grow pb-12">
        {showLogs && (
          <div className="mb-8 bg-slate-900 text-slate-300 p-4 rounded-xl font-mono text-xs max-h-48 overflow-y-auto border border-slate-700 shadow-lg">
            <div className="flex justify-between items-center mb-2 border-b border-slate-700 pb-2">
              <span className="font-bold text-indigo-400 uppercase tracking-widest">Debug Console</span>
              <button onClick={() => setLogs([])} className="hover:text-white transition-colors">Clear</button>
            </div>
            {logs.length === 0 ? <p className="italic opacity-50">No logs yet...</p> : logs.map((log, i) => <div key={i}>{log}</div>)}
          </div>
        )}
        {status === AppStatus.IDLE && (
          <div className="mt-12">
            <div className="border-3 border-dashed border-slate-300 rounded-3xl p-12 flex flex-col items-center justify-center bg-white shadow-xl text-center">
              <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
                <Layers size={32} />
              </div>
              <h2 className="text-2xl font-bold text-slate-800 mb-2">Process Exam Paper</h2>
              <p className="text-slate-500 mb-8 max-w-md">Upload a PDF to split it into individual questions using AI vision.</p>
              <div className="flex flex-col sm:flex-row gap-4 w-full justify-center">
                <button onClick={() => fileInputRef.current?.click()} className="flex-1 max-w-xs bg-indigo-600 text-white px-8 py-4 rounded-2xl font-bold shadow-lg hover:bg-indigo-700 transition-all flex items-center justify-center gap-2">
                  <FileUp size={20} /> Local Upload
                </button>
              </div>
              <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="application/pdf" />
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-start space-x-3 mb-8">
            <AlertCircle size={20} className="mt-0.5 shrink-0" />
            <div><p className="font-bold">Error</p><p className="text-sm">{error}</p></div>
          </div>
        )}

        {status === AppStatus.ANALYZING && <LoadingOverlay message="Detecting question boundaries..." />}
        {status === AppStatus.OCR && (
          <LoadingOverlay 
            message={`Performing OCR (Searchable Text)... ${ocrProgress}%`} 
            progress={ocrProgress}
          />
        )}
        {status === AppStatus.SPLITTING && <LoadingOverlay message="Extracting segments..." />}

        {status === AppStatus.READY && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Results</h2>
                <p className="text-slate-500 text-sm">Processed: {fileName}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={handleDownloadAll} className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg"><Archive size={20} /> ZIP</button>
              </div>
            </div>
            <div className="grid gap-4">{questions.map((q) => <QuestionCard key={q.id} question={q} onDownload={downloadQuestion} />)}</div>
          </div>
        )}
      </main>
      <footer className="w-full py-8 text-center text-slate-400 text-xs">
        <p>&copy; 2024 Exam Splitter AI. Powered by Gemini Flash Vision.</p>
      </footer>
    </div>
  );
};

export default App;
