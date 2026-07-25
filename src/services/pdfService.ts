import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { generateQrCode } from './qrCodeService';

const POINTS_PER_MM = 2.83465;
const QR_SIZE_MM = 40;
const QR_SIZE_POINTS = QR_SIZE_MM * POINTS_PER_MM;
const MARGIN_POINTS = 20;
const TEXT_MARGIN = 8;

export const addQrCodeToPdf = async (
  pdfFile: File,
  url: string
): Promise<Blob> => {
  try {
    const pdfBytes = await pdfFile.arrayBuffer();
    const pdfDoc = await PDFDocument.load(pdfBytes);
    
    const qrCodeDataUrl = await generateQrCode(url, {
      errorCorrectionLevel: 'H',
      width: 1024,
      margin: 4,
    });
    
    const qrImageBytes = await fetch(qrCodeDataUrl).then((res) => res.arrayBuffer());
    const qrImage = await pdfDoc.embedPng(qrImageBytes);
    
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const text = 'Scan to view this PDF';
    const fontSize = 10;
    const textWidth = font.widthOfTextAtSize(text, fontSize);
    
    const lastPageIndex = pdfDoc.getPageCount() - 1;
    let targetPage = pdfDoc.getPage(lastPageIndex);
    const { width: pageWidth, height: pageHeight } = targetPage.getSize();
    
    const qrX = pageWidth - QR_SIZE_POINTS - MARGIN_POINTS;
    const qrY = MARGIN_POINTS;
    
    const backgroundPadding = 10;
    const backgroundHeight = QR_SIZE_POINTS + fontSize + TEXT_MARGIN + (backgroundPadding * 2);
    const backgroundWidth = QR_SIZE_POINTS + (backgroundPadding * 2);
    
    const hasSpaceOnLastPage = qrY + backgroundHeight < pageHeight - MARGIN_POINTS;
    
    if (!hasSpaceOnLastPage) {
      targetPage = pdfDoc.addPage([pageWidth, pageHeight]);
    }
    
    const finalPageWidth = targetPage.getSize().width;
    const finalPageHeight = targetPage.getSize().height;
    
    let finalQrX: number;
    let finalQrY: number;
    
    if (!hasSpaceOnLastPage) {
      finalQrX = (finalPageWidth - QR_SIZE_POINTS) / 2;
      finalQrY = (finalPageHeight - backgroundHeight) / 2 + backgroundPadding;
    } else {
      finalQrX = qrX;
      finalQrY = qrY + backgroundPadding;
    }
    
    const backgroundX = finalQrX - backgroundPadding;
    const backgroundY = finalQrY - backgroundPadding;
    
    targetPage.drawRectangle({
      x: backgroundX,
      y: backgroundY,
      width: backgroundWidth,
      height: backgroundHeight,
      color: rgb(1, 1, 1),
    });
    
    targetPage.drawImage(qrImage, {
      x: finalQrX,
      y: finalQrY + fontSize + TEXT_MARGIN,
      width: QR_SIZE_POINTS,
      height: QR_SIZE_POINTS,
    });
    
    const textX = finalQrX + (QR_SIZE_POINTS - textWidth) / 2;
    const textY = finalQrY;
    
    targetPage.drawText(text, {
      x: textX,
      y: textY,
      size: fontSize,
      font: font,
      color: rgb(0, 0, 0),
    });
    
    const modifiedPdfBytes = await pdfDoc.save();
    
    return new Blob([modifiedPdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  } catch (error) {
    throw new Error(`Failed to add QR code to PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};
