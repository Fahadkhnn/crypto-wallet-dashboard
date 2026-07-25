import { useState } from 'react';
import { PdfUpload } from './components/PdfUpload';
import { PdfFileInfo } from './components/PdfFileInfo';
import { PdfUrlInput } from './components/PdfUrlInput';
import { QrPreview } from './components/QrPreview';
import { GeneratePdfButton } from './components/GeneratePdfButton';
import { DownloadPdf } from './components/DownloadPdf';
import { addQrCodeToPdf } from './services/pdfService';
import type { PdfFile, PdfGenerationState } from './types/pdf';

function App() {
  const [pdfFile, setPdfFile] = useState<PdfFile | null>(null);
  const [url, setUrl] = useState('');
  const [isUrlValid, setIsUrlValid] = useState(false);
  const [uploadError, setUploadError] = useState<string>('');
  const [generationState, setGenerationState] = useState<PdfGenerationState>({
    isGenerating: false,
    isComplete: false,
    error: null,
    modifiedPdfBlob: null,
  });

  const handleFileSelect = (file: PdfFile) => {
    setPdfFile(file);
    setUploadError('');
    resetGeneration();
  };

  const handleError = (error: string) => {
    setUploadError(error);
    setPdfFile(null);
  };

  const handleUrlChange = (newUrl: string) => {
    setUrl(newUrl);
    resetGeneration();
  };

  const handleUrlValidation = (isValid: boolean) => {
    setIsUrlValid(isValid);
  };

  const resetGeneration = () => {
    setGenerationState({
      isGenerating: false,
      isComplete: false,
      error: null,
      modifiedPdfBlob: null,
    });
  };

  const handleReset = () => {
    setPdfFile(null);
    setUrl('');
    setIsUrlValid(false);
    setUploadError('');
    resetGeneration();
  };

  const handleGenerate = async () => {
    if (!pdfFile || !url || !isUrlValid) return;

    setGenerationState({
      isGenerating: true,
      isComplete: false,
      error: null,
      modifiedPdfBlob: null,
    });

    try {
      const modifiedBlob = await addQrCodeToPdf(pdfFile.file, url);
      
      setGenerationState({
        isGenerating: false,
        isComplete: true,
        error: null,
        modifiedPdfBlob: modifiedBlob,
      });
    } catch (error) {
      setGenerationState({
        isGenerating: false,
        isComplete: false,
        error: error instanceof Error ? error.message : 'Failed to generate PDF',
        modifiedPdfBlob: null,
      });
    }
  };

  const canGenerate = pdfFile !== null && isUrlValid && !generationState.isGenerating;

  return (
    <div className="app">
      <div className="container">
        <header className="header">
          <h1 className="title">PDF QR Code Generator</h1>
          <p className="subtitle">
            Add a scannable QR code to your PDF documents
          </p>
        </header>

        <div className="card">
          <div className="form-section">
            <h2 className="section-title">Upload PDF</h2>
            {!pdfFile ? (
              <PdfUpload
                onFileSelect={handleFileSelect}
                onError={handleError}
                disabled={generationState.isGenerating}
              />
            ) : (
              <PdfFileInfo file={pdfFile} />
            )}
            {uploadError && (
              <div className="error-message" role="alert">
                {uploadError}
              </div>
            )}
          </div>

          {pdfFile && (
            <>
              <div className="form-section">
                <h2 className="section-title">Enter PDF URL</h2>
                <PdfUrlInput
                  url={url}
                  onUrlChange={handleUrlChange}
                  onValidation={handleUrlValidation}
                  disabled={generationState.isGenerating}
                />
              </div>

              {isUrlValid && url && (
                <div className="form-section">
                  <QrPreview url={url} />
                </div>
              )}

              <div className="form-section">
                <GeneratePdfButton
                  onClick={handleGenerate}
                  disabled={!canGenerate}
                  loading={generationState.isGenerating}
                />
              </div>

              {generationState.error && (
                <div className="error-message" role="alert">
                  {generationState.error}
                </div>
              )}

              {generationState.isComplete && generationState.modifiedPdfBlob && (
                <div className="form-section">
                  <DownloadPdf
                    pdfBlob={generationState.modifiedPdfBlob}
                    originalFileName={pdfFile.name}
                  />
                </div>
              )}

              <div className="form-section">
                <button onClick={handleReset} className="reset-button">
                  Reset
                </button>
              </div>
            </>
          )}
        </div>

        <footer className="footer">
          <p>Frontend-only application. All processing happens in your browser.</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
