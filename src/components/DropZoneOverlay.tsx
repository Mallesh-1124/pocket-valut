import React, { useState, useEffect } from 'react';
import { UploadCloud } from 'lucide-react';

interface DropZoneOverlayProps {
  onFileDrop: (file: File) => void;
}

export const DropZoneOverlay: React.FC<DropZoneOverlayProps> = ({ onFileDrop }) => {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  useEffect(() => {
    let dragCounter = 0;

    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter++;
      if (e.dataTransfer?.items && e.dataTransfer.items.length > 0) {
        setIsDraggingOver(true);
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter--;
      if (dragCounter === 0) {
        setIsDraggingOver(false);
      }
    };

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter = 0;
      setIsDraggingOver(false);

      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0];
        onFileDrop(file);
      }
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('drop', handleDrop);
    };
  }, [onFileDrop]);

  if (!isDraggingOver) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/80 backdrop-blur-md border-4 border-dashed border-indigo-400 p-8 pointer-events-none transition-all">
      <div className="text-center space-y-3">
        <div className="w-20 h-20 mx-auto rounded-2xl bg-indigo-600/30 border border-indigo-400 flex items-center justify-center text-indigo-300">
          <UploadCloud className="w-10 h-10 animate-bounce" />
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight">Drop File to Save in PocketVault</h2>
        <p className="text-sm text-indigo-200">
          Drop any document, image, or text file up to 25 MiB
        </p>
      </div>
    </div>
  );
};
