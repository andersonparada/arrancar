/** «¿Ya se había preparado?»: cómo se pregunta al anular lo que se hace al momento (`PRODUCCION.md` §8.2). Sin Vue. */
import type { Venta } from '../servicios/ventas.api';

const deLaMercaderia = (venta: Venta) =>
  venta.lineas.filter((linea) => linea.estadoDeDescarga === 'hecha' || linea.estadoDeDescarga === 'pendiente');

/** Todo lo que lleva mercadería se hace al momento. */
export const todoEsAlMomento = (venta: Venta): boolean => {
  const lineas = deLaMercaderia(venta);
  return lineas.length > 0 && lineas.every((linea) => linea.descarga === 'receta');
};

export interface PreguntaDeAnulacion {
  titulo: string;
  ayuda: string;
  opciones: { volvio: boolean; texto: string }[];
}

const DE_MERCADERIA: PreguntaDeAnulacion = {
  titulo: '¿Volvió la mercadería?',
  ayuda:
    'Si volvió dañada, márquela como volvió y registre después el ajuste. Si el cliente la tiene y no pagó, no anule la venta.',
  opciones: [
    { volvio: true, texto: 'Sí, volvió' },
    { volvio: false, texto: 'No volvió' },
  ],
};

const DE_LO_PREPARADO: PreguntaDeAnulacion = {
  titulo: '¿Ya se había preparado?',
  ayuda: 'Si no, los ingredientes vuelven a la bodega. Si ya se había preparado, diga qué pasó con ello.',
  opciones: [
    { volvio: true, texto: 'No' },
    { volvio: false, texto: 'Sí, ya se había preparado' },
  ],
};

const AYUDA_DE_LA_MEZCLA = ' De lo que se prepara al momento, conteste que volvió solo si no se había preparado.';

export function preguntaDeAnulacion(venta: Venta): PreguntaDeAnulacion {
  if (todoEsAlMomento(venta)) return DE_LO_PREPARADO;
  const hayAlMomento = deLaMercaderia(venta).some((linea) => linea.descarga === 'receta');
  return hayAlMomento ? { ...DE_MERCADERIA, ayuda: DE_MERCADERIA.ayuda + AYUDA_DE_LA_MEZCLA } : DE_MERCADERIA;
}
