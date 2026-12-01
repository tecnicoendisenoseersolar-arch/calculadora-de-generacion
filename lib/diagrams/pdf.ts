import { jsPDF } from 'jspdf';
import type { Scene } from './types';
export function scenesToPdf(scenes: Scene[]) {
    if (!scenes.length)
        throw new Error('No hay hojas para exportar.');
    for (const scene of scenes)
        if (scene.warnings?.length)
            throw new Error(scene.warnings.join(' '));
    const first = scenes[0], pdf = new jsPDF({ unit: 'mm', format: [first.width, first.height], orientation: first.width > first.height ? 'landscape' : 'portrait', compress: true });
    pdf.setProperties({ title: 'SEERSOLAR - plantilla documental de revisión', author: 'SEER solar', subject: 'Borrador documental. Sin aprobación técnica ni firma digital.' });
    scenes.forEach((scene, i) => {
        if (i)
            pdf.addPage([scene.width, scene.height], scene.width > scene.height ? 'landscape' : 'portrait');
        for (const e of scene.elements) {
            if (e.type === 'line') {
                pdf.setDrawColor(e.color);
                pdf.setLineWidth(e.width);
                pdf.setLineDashPattern(e.dash ? [2, 2] : [], 0);
                pdf.line(e.x1, e.y1, e.x2, e.y2);
                pdf.setLineDashPattern([], 0);
            }
            else if (e.type === 'circle' || e.type === 'polygon') {
                pdf.setDrawColor(e.color);
                pdf.setLineWidth(e.lineWidth);
                if (e.fill)
                    pdf.setFillColor(e.fill);
                if (e.type === 'circle')
                    pdf.circle(e.x, e.y, e.radius, e.fill ? 'FD' : 'S');
                else if (e.points.length > 2) {
                    const points = [...e.points.slice(1), e.points[0]];
                    let previous = e.points[0];
                    const vectors = points.map(p => { const delta: [
                        number,
                        number
                    ] = [p.x - previous.x, p.y - previous.y]; previous = p; return delta; });
                    pdf.lines(vectors, e.points[0].x, e.points[0].y, [1, 1], e.fill ? 'FD' : 'S', true);
                }
            }
            else if (e.type === 'rect') {
                pdf.setDrawColor(e.color);
                pdf.setLineWidth(e.lineWidth);
                if (e.fill)
                    pdf.setFillColor(e.fill);
                pdf.rect(e.x, e.y, e.width, e.height, e.fill ? 'FD' : 'S');
            }
            else if (e.type === 'image') {
                const props = pdf.getImageProperties(e.data), scale = Math.min(e.width / props.width, e.height / props.height), w = props.width * scale, h = props.height * scale;
                pdf.addImage(e.data, 'PNG', e.x + (e.width - w) / 2, e.y + (e.height - h) / 2, w, h);
            }
            else {
                pdf.setFont(e.font === 'serif' ? 'times' : 'helvetica', e.bold ? 'bold' : 'normal');
                pdf.setFontSize(e.size * 72 / 25.4);
                pdf.setTextColor(e.color);
                pdf.text(e.text, e.x, e.y, { align: e.align || 'left' });
            }
        }
    });
    return pdf;
}
