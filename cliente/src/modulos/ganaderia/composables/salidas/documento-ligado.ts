import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Venta } from '../../servicios/ventas.api';

type ConLigado = Pick<Venta, 'documentoLigado' | 'moduloDelDocumento'>;

const tipoDe = ({ moduloDelDocumento }: ConLigado) =>
  moduloDelDocumento === 'cuentas-por-cobrar' ? 'Venta' : 'Factura';

/** «Factura F-503, 05/02/2027, Pedro Ruiz, Q1,500.00» o «Venta CV-98, factura A-12, …»; sin el monto, sin permiso. */
export function resumenDelLigado(venta: ConLigado): string | null {
  const documento = venta.documentoLigado;
  if (!documento) return null;
  const { numero, factura, fecha, cliente, total, moneda } = documento;
  const monto = total === null ? [] : [formatearMonto(total, moneda ?? undefined)];
  const suFactura = factura ? [`factura ${factura}`] : [];
  return [`${tipoDe(venta)} ${numero}`, ...suFactura, formatearFecha(fecha), cliente, ...monto].join(', ');
}

/** En qué no coincide lo ligado con la venta de ganado. */
export function avisosDelLigado(venta: ConLigado): string[] {
  const { otroComprador, otroMonto } = venta.documentoLigado ?? {};
  const avisos = [
    otroComprador && 'El documento está a nombre de otra persona que la venta.',
    otroMonto && 'El total del documento no es el de la venta.',
  ];
  return avisos.filter((aviso): aviso is string => !!aviso);
}
