import { formatearTexto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { DocumentoNumerado, Numeracion } from '../../servicios/numeraciones.api';

const DOCUMENTO_CORTO: Record<DocumentoNumerado, string> = {
  venta: 'Comprobante de venta',
  recibo_de_pago: 'Recibo de pago',
  recibo_de_cobro: 'Recibo de cobro',
};

/** El próximo número, o por qué no se ve: solo quien tiene acceso a la caja lo ve. */
const textoDelProximo = (numeracion: Numeracion): string =>
  numeracion.vistaPrevia ? `No. ${numeracion.vistaPrevia}` : 'Solo con acceso a su caja';

/** Lo que muestra la tarjeta de la numeración además del nombre, ya con formato. */
export const detallesDeNumeracion = (numeracion: Numeracion): DetalleDeRegistro[] => [
  { etiqueta: 'Numera', valor: DOCUMENTO_CORTO[numeracion.documento] },
  { etiqueta: 'Prefijo', valor: numeracion.prefijo },
  { etiqueta: 'Forma', valor: formatearTexto(numeracion.formaNombre) },
  { etiqueta: 'Caja', valor: numeracion.cajaId ? formatearTexto(numeracion.cajaNombre) : 'Todas (general)' },
  { etiqueta: 'Sigue', valor: textoDelProximo(numeracion) },
];
