import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { FichaDeVenta } from '../../servicios/ventas.api';

type ConLigado = Pick<FichaDeVenta, 'documentoLigado' | 'moduloDelDocumento'>;

const tipoDe = ({ moduloDelDocumento }: ConLigado) =>
  moduloDelDocumento === 'cuentas-por-cobrar' ? 'Venta' : 'Factura';

/** «Factura F-503, 05/02/2027, Pedro Ruiz, Q1,500.00»; sin permiso de ver el monto, sin él. */
export function resumenDelLigado(venta: ConLigado): string | null {
  const documento = venta.documentoLigado;
  if (!documento) return null;
  const { numero, fecha, cliente, total, moneda } = documento;
  const monto = total === null ? [] : [formatearMonto(total, moneda ?? undefined)];
  return [`${tipoDe(venta)} ${numero}`, formatearFecha(fecha), cliente, ...monto].join(', ');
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
