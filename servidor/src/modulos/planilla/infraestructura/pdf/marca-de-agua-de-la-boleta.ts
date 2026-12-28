import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { MARCA_DE_PROYECTO } from '../../aplicacion/impresion/marcas-del-impreso.js';

/** La marca diagonal que cruza toda la hoja de un proyecto; se dibuja primero y el contenido queda encima. */
export function dibujarMarcaDeAgua(pincel: PincelDelPdf, [ancho, alto]: readonly [number, number]): void {
  const { documento } = pincel;
  documento.save();
  documento.opacity(0.16).rotate(-35, { origin: [ancho / 2, alto / 2] });
  pincel.texto(
    'PROYECTO',
    { x: 0, y: alto / 2 - 60, ancho },
    { tamano: 96, negrita: true, alinear: 'center', color: '#B00020' },
  );
  pincel.texto(
    MARCA_DE_PROYECTO,
    { x: 0, y: alto / 2 + 50, ancho },
    { tamano: 17, negrita: true, alinear: 'center', color: '#B00020', maximo: 100 },
  );
  documento.restore();
}
