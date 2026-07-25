import QRCode from 'qrcode';
import type { QrCodeOptions } from '../types/pdf';

export const generateQrCode = async (
  url: string,
  options: QrCodeOptions = {
    errorCorrectionLevel: 'H',
    width: 1024,
    margin: 4,
  }
): Promise<string> => {
  try {
    const qrCodeDataUrl = await QRCode.toDataURL(url, {
      errorCorrectionLevel: options.errorCorrectionLevel,
      width: options.width,
      margin: options.margin,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
      type: 'image/png',
    });
    
    return qrCodeDataUrl;
  } catch (error) {
    throw new Error(`Failed to generate QR code: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};
