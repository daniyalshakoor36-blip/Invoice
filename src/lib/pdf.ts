import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

export async function downloadElementAsA4Pdf(
  element: HTMLElement,
  filename: string
): Promise<void> {
  // Temporarily remove transform scaling if wrapped in a preview scaler
  const dataUrl = await toPng(element, {
    quality: 1,
    pixelRatio: 2.2,
    backgroundColor: '#ffffff',
    cacheBust: true,
    style: {
      transform: 'none',
      margin: '0',
      boxShadow: 'none',
    },
  });

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not render invoice image for PDF export.'));
    img.src = dataUrl;
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const imgRatio = img.width / img.height;
  const renderWidth = pageWidth;
  const renderHeight = renderWidth / imgRatio;

  if (renderHeight <= pageHeight) {
    pdf.addImage(dataUrl, 'PNG', 0, 0, renderWidth, renderHeight, undefined, 'FAST');
  } else {
    let remainingHeight = renderHeight;
    let positionY = 0;
    pdf.addImage(dataUrl, 'PNG', 0, positionY, renderWidth, renderHeight, undefined, 'FAST');
    remainingHeight -= pageHeight;

    while (remainingHeight > 0.5) {
      positionY -= pageHeight;
      pdf.addPage();
      pdf.addImage(dataUrl, 'PNG', 0, positionY, renderWidth, renderHeight, undefined, 'FAST');
      remainingHeight -= pageHeight;
    }
  }

  const safeName = filename.replace(/[^a-zA-Z0-9_\-.]/g, '_') || 'invoice.pdf';
  pdf.save(safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf`);
}
