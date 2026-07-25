import { useEffect, useState } from 'react';
import { generateQrCode } from '../services/qrCodeService';

interface QrPreviewProps {
  url: string;
}

export const QrPreview = ({ url }: QrPreviewProps) => {
  const [qrCode, setQrCode] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const generatePreview = async () => {
      if (!url) {
        setQrCode('');
        return;
      }

      setLoading(true);
      setError('');

      try {
        const qrDataUrl = await generateQrCode(url);
        setQrCode(qrDataUrl);
      } catch (err) {
        setError('Failed to generate QR code preview');
        console.error('QR code generation error:', err);
      } finally {
        setLoading(false);
      }
    };

    generatePreview();
  }, [url]);

  if (!url) return null;

  return (
    <div className="qr-preview-container">
      <h3 className="qr-preview-title">QR Code Preview</h3>
      <div className="qr-preview-content">
        {loading && <div className="qr-loading">Generating QR code...</div>}
        {error && <div className="qr-error">{error}</div>}
        {qrCode && !loading && (
          <img
            src={qrCode}
            alt="QR Code Preview"
            className="qr-preview-image"
          />
        )}
      </div>
      <p className="qr-preview-text">Scan to view this PDF</p>
    </div>
  );
};
