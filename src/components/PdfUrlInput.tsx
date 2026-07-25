import { useState } from 'react';
import { pdfUrlSchema } from '../schemas/pdfSchema';

interface PdfUrlInputProps {
  url: string;
  onUrlChange: (url: string) => void;
  onValidation: (isValid: boolean) => void;
  disabled?: boolean;
}

export const PdfUrlInput = ({ url, onUrlChange, onValidation, disabled }: PdfUrlInputProps) => {
  const [error, setError] = useState<string>('');
  const [touched, setTouched] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newUrl = e.target.value;
    onUrlChange(newUrl);

    if (touched && newUrl.trim()) {
      validateUrl(newUrl);
    } else if (!newUrl.trim()) {
      setError('');
      onValidation(false);
    }
  };

  const handleBlur = () => {
    setTouched(true);
    if (url.trim()) {
      validateUrl(url);
    }
  };

  const validateUrl = (urlToValidate: string) => {
    try {
      pdfUrlSchema.parse(urlToValidate);
      setError('');
      onValidation(true);
    } catch (err) {
      setError('Please enter a valid public HTTPS PDF URL.');
      onValidation(false);
    }
  };

  return (
    <div className="url-input-container">
      <label htmlFor="pdf-url" className="url-label">
        PDF Public URL
      </label>
      <input
        id="pdf-url"
        type="url"
        className={`url-input ${error ? 'error' : ''}`}
        placeholder="https://example.com/document.pdf"
        value={url}
        onChange={handleChange}
        onBlur={handleBlur}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? 'url-error' : 'url-help'}
      />
      <p className="url-help" id="url-help">
        Enter the public online link of the PDF. A local computer file cannot open on another phone after scanning.
      </p>
      {error && (
        <p className="url-error" id="url-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
