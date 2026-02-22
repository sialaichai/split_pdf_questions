
import React from 'react';
import { QuestionRange } from '../types';
import { Download, FileText, Scissors } from 'lucide-react';

interface QuestionCardProps {
  question: QuestionRange;
  onDownload: (q: QuestionRange) => void;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({ question, onDownload }) => {
  const pageSummary = question.parts.length === 1 
    ? `Page ${question.parts[0].pageNumber}`
    : `${question.parts.length} segments across pages ${question.parts[0].pageNumber} to ${question.parts[question.parts.length - 1].pageNumber}`;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-all flex items-center justify-between group">
      <div className="flex items-center space-x-4">
        <div className="p-3 bg-indigo-50 rounded-lg text-indigo-600 group-hover:bg-indigo-100 transition-colors relative">
          <FileText size={24} />
          <div className="absolute -top-1 -right-1 bg-white rounded-full p-0.5 shadow-sm text-indigo-400">
            <Scissors size={10} />
          </div>
        </div>
        <div>
          <h3 className="font-semibold text-slate-800 text-lg">{question.title}</h3>
          <p className="text-sm text-slate-500">
            {pageSummary} (Cropped)
          </p>
        </div>
      </div>
      
      <button
        onClick={() => onDownload(question)}
        className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-colors shadow-sm"
      >
        <Download size={18} />
        <span>Download Question</span>
      </button>
    </div>
  );
};
