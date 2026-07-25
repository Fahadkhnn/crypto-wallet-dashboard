import { pdfFileSchema } from '../schemas/pdfSchema';

export const validatePdfFile = (file: File): { valid: boolean; error?: string } => {
  try {
    pdfFileSchema.parse(file);
    return { valid: true };
  } catch (error) {
    if (error instanceof Error) {
      return { valid: false, error: error.message };
    }
    return { valid: false, error: 'Invalid file' };
  }
};

export const isPdfFile = (file: File): boolean => {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
};
