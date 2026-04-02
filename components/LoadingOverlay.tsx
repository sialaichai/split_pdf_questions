
import React from 'react';

interface LoadingOverlayProps {
  message: string;
  progress?: number;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message, progress }) => {
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex flex-col items-center justify-center text-white p-6">
      {progress === undefined ? (
        <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4 shadow-xl"></div>
      ) : (
        <div className="w-full max-w-xs bg-slate-700 h-4 rounded-full overflow-hidden mb-6 shadow-inner border border-slate-600">
          <div 
            className="h-full bg-indigo-500 transition-all duration-300 ease-out shadow-[0_0_10px_rgba(99,102,241,0.5)]" 
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
      <p className="text-xl font-medium animate-pulse">{message}</p>
      <p className="mt-2 text-slate-300 text-sm max-w-xs text-center">
        {progress !== undefined ? "This may take a minute for longer papers..." : "Our AI is examining the structure of your exam papers..."}
      </p>
    </div>
  );
};
