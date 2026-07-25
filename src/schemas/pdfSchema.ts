import { z } from 'zod';

export const pdfUrlSchema = z
  .string()
  .trim()
  .min(1, { message: 'Please enter a valid public HTTPS PDF URL.' })
  .refine((url) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') {
        return false;
      }
      if (!parsed.hostname || parsed.hostname.length === 0) {
        return false;
      }
      const pathname = parsed.pathname.toLowerCase();
      return pathname.endsWith('.pdf');
    } catch {
      return false;
    }
  }, { message: 'Please enter a valid public HTTPS PDF URL.' });

export const pdfFileSchema = z
  .instanceof(File)
  .refine((file) => file.type === 'application/pdf', {
    message: 'Only PDF files are allowed',
  })
  .refine((file) => file.size <= 25 * 1024 * 1024, {
    message: 'File size must be less than 25 MB',
  });

export type PdfUrl = z.infer<typeof pdfUrlSchema>;
