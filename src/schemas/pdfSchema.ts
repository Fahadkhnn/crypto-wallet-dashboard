import { z } from 'zod';

export const pdfUrlSchema = z
  .string()
  .url({ message: 'Please enter a valid URL' })
  .startsWith('https://', { message: 'URL must start with https://' })
  .refine((url) => {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' && parsed.hostname.length > 0;
    } catch {
      return false;
    }
  }, { message: 'Invalid HTTPS URL format' });

export const pdfFileSchema = z
  .instanceof(File)
  .refine((file) => file.type === 'application/pdf', {
    message: 'Only PDF files are allowed',
  })
  .refine((file) => file.size <= 25 * 1024 * 1024, {
    message: 'File size must be less than 25 MB',
  });

export type PdfUrl = z.infer<typeof pdfUrlSchema>;
