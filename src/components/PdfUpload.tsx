import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { validatePdfFile } from '../utils/fileValidation';
import type { PdfFile } from '../types/pdf';

interface PdfUploadProps {
  onFileSelect: (file: PdfFile) => void;
  onError: (error: string) => void;
  disabled?: boolean;
}

export const PdfUpload = ({ onFileSelect, onError, disabled }: PdfUploadProps) => {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) {
        onError('No file selected');
        return;
      }

      const file = acceptedFiles[0];
      const validation = validatePdfFile(file);

      if (!validation.valid) {
        onError(validation.error || 'Invalid file');
        return;
      }

      onFileSelect({
        file,
        name: file.name,
        size: file.size,
      });
    },
    [onFileSelect, onError]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
    },
    maxFiles: 1,
    maxSize: 25 * 1024 * 1024,
    disabled,
  });

  return (
    <div
      {...getRootProps()}
      className={`upload-zone ${isDragActive ? 'drag-active' : ''} ${disabled ? 'disabled' : ''}`}
    >
      <input {...getInputProps()} />
      <div className="upload-icon">📄</div>
      {isDragActive ? (
        <p className="upload-text">Drop the PDF file here</p>
      ) : (
        <>
          <p className="upload-text">Drag and drop a PDF file here</p>
          <p className="upload-subtext">or click to select a file</p>
          <p className="upload-limit">Maximum file size: 25 MB</p>
        </>
      )}
    </div>
  );
};
