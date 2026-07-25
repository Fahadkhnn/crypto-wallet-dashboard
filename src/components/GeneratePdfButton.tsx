interface GeneratePdfButtonProps {
  onClick: () => void;
  disabled: boolean;
  loading: boolean;
}

export const GeneratePdfButton = ({ onClick, disabled, loading }: GeneratePdfButtonProps) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      className="generate-button"
      aria-busy={loading}
    >
      {loading ? (
        <>
          <span className="spinner"></span>
          Generating PDF...
        </>
      ) : (
        'Generate PDF with QR Code'
      )}
    </button>
  );
};
