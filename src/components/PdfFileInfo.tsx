import { formatFileSize } from '../utils/formatFileSize';
import type { PdfFile } from '../types/pdf';

interface PdfFileInfoProps {
  file: PdfFile;
}

export const PdfFileInfo = ({ file }: PdfFileInfoProps) => {
  return (
    <div className="file-info">
      <div className="file-info-icon">✓</div>
      <div className="file-info-details">
        <p className="file-name">{file.name}</p>
        <p className="file-size">{formatFileSize(file.size)}</p>
      </div>
    </div>
  );
};
