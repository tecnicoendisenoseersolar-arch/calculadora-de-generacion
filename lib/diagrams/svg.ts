import type { Scene } from './types';
export const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
export function sceneToSvg(scene: Scene) {
    const body = scene.elements.map(e => {
        if (e.type === 'circle')
            return `<circle cx="${e.x}" cy="${e.y}" r="${e.radius}" fill="${e.fill || 'none'}" stroke="${e.color}" stroke-width="${e.lineWidth}"/>`;
        if (e.type === 'polygon')
            return `<polygon points="${e.points.map(p => `${p.x},${p.y}`).join(' ')}" fill="${e.fill || 'none'}" stroke="${e.color}" stroke-width="${e.lineWidth}"/>`;
        if (e.type === 'line')
            return `<line x1="${e.x1}" y1="${e.y1}" x2="${e.x2}" y2="${e.y2}" stroke="${e.color}" stroke-width="${e.width}"${e.dash ? ' stroke-dasharray="2 2"' : ''}/>`;
        if (e.type === 'rect')
            return `<rect x="${e.x}" y="${e.y}" width="${e.width}" height="${e.height}" fill="${e.fill || 'none'}" stroke="${e.color}" stroke-width="${e.lineWidth}"/>`;
        if (e.type === 'image')
            return `<image x="${e.x}" y="${e.y}" width="${e.width}" height="${e.height}" preserveAspectRatio="xMidYMid meet" href="${xml(e.data)}"/>`;
        return `<text x="${e.x}" y="${e.y}" font-size="${e.size}" font-family="${e.font === 'serif' ? 'Times New Roman, Liberation Serif, serif' : 'Arial, Liberation Sans, sans-serif'}"${e.bold ? ' font-weight="bold"' : ''} text-anchor="${e.align === 'center' ? 'middle' : e.align === 'right' ? 'end' : 'start'}" fill="${e.color}">${xml(e.text)}</text>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${scene.width}mm" height="${scene.height}mm" viewBox="0 0 ${scene.width} ${scene.height}" role="img"><title>Plantilla documental Seersolar - borrador sin validez de emisión</title><rect width="100%" height="100%" fill="white"/>${body}</svg>`;
}
