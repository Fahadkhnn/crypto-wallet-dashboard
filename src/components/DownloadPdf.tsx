import { useEffect, useState } from 'react';

interface DownloadPdfProps {
  pdfBlob: Blob | null;
  originalFileName: string;
}

export const DownloadPdf = ({ pdfBlob, originalFileName }: DownloadPdfProps) => {
  const [downloadUrl, setDownloadUrl] = useState<string>('');

  useEffect(() => {
    if (pdfBlob) {
      const url = URL.createObjectURL(pdfBlob);
      setDownloadUrl(url);

      return () => {
        URL.revokeObjectURL(url);
      };
    }
  }, [pdfBlob]);

  if (!pdfBlob) return null;

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = downloadUrl;
    
    const fileNameWithoutExt = originalFileName.replace(/\.pdf$/i, '');
    link.download = `${fileNameWithoutExt}_with_qr.pdf`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="download-section">
      <div className="success-message">
        <span className="success-icon">✓</span>
        PDF generated successfully!
      </div>
      <button onClick={handleDownload} className="download-button">
        Download PDF with QR Code
      </button>
    </div>
  );
};
