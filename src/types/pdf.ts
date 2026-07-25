export interface PdfFile {
  file: File;
  name: string;
  size: number;
}

export interface PdfGenerationState {
  isGenerating: boolean;
  isComplete: boolean;
  error: string | null;
  modifiedPdfBlob: Blob | null;
}

export interface QrCodeOptions {
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H';
  width: number;
  margin: number;
}
