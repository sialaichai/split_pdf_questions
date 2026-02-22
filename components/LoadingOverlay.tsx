
import React from 'react';

interface LoadingOverlayProps {
  message: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message }) => {
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex flex-col items-center justify-center text-white p-6">
      <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4 shadow-xl"></div>
      <p className="text-xl font-medium animate-pulse">{message}</p>
      <p className="mt-2 text-slate-300 text-sm max-w-xs text-center">
        Our AI is examining the structure of your exam papers...
      </p>
    </div>
  );
};
