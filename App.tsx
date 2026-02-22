
import React, { useState, useRef } from 'react';
import { FileUp, AlertCircle, RefreshCw, Layers, Archive } from 'lucide-react';
import JSZip from 'jszip';
import { AppStatus, QuestionRange } from './types';
import { pdfToImages, extractQuestionContent } from './services/pdfProcessor';
import { analyzeExamBoundaries } from './services/geminiService';
import { LoadingOverlay } from './components/LoadingOverlay';
import { QuestionCard } from './components/QuestionCard';

const App: React.FC = () => {
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionRange[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfBufferRef = useRef<ArrayBuffer | null>(null);

  const processBuffer = async (buffer: ArrayBuffer, name: string) => {
    try {
      setFileName(name);
      setError(null);
      pdfBufferRef.current = buffer;
      setStatus(AppStatus.ANALYZING);
      const blob = new Blob([buffer], { type: 'application/pdf' });
      const images = await pdfToImages(blob as any);
      const boundaries = await analyzeExamBoundaries(images);
      
      setStatus(AppStatus.SPLITTING);
      const splitQuestions: QuestionRange[] = [];
      for (const boundary of boundaries) {
        if (!pdfBufferRef.current) continue;
        const pdfBlob = await extractQuestionContent(pdfBufferRef.current, boundary.parts);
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
    } catch (err: any) {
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
