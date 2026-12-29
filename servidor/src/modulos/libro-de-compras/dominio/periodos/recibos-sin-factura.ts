import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoLegible } from '../../../core/compartido/dominio/monto-legible.js';

/** Un recibo vigente al que no le han dado factura. */
export interface ReciboSinFactura {
  proveedorId: string;
  nit: string | null;
  totalCentavos: number;
  fechaEmision: string;
}

export interface AvisoDeRecibos {
  codigo: 'recibos_sin_factura' | 'recibos_de_proveedores_sin_nit';
  mensaje: string;
  cantidad: number;
}

const MILISEGUNDOS_POR_DIA = 86_400_000;

const diasDesde = (fecha: string, hoy: string): number =>
  Math.round((Date.parse(hoy) - Date.parse(fecha)) / MILISEGUNDOS_POR_DIA);

const contar = (cantidad: number, uno: string, varios: string) => `${cantidad} ${cantidad === 1 ? uno : varios}`;

function pedirFacturas(recibos: readonly ReciboSinFactura[], hoy: string, conCredito: boolean): AvisoDeRecibos {
  const proveedores = new Set(recibos.map((recibo) => recibo.proveedorId)).size;
  const total = recibos.reduce((suma, recibo) => suma + recibo.totalCentavos, 0);
  const masViejo = recibos.map((recibo) => recibo.fechaEmision).sort()[0]!;
  const mensaje = [
    `Pida estas facturas: ${contar(recibos.length, 'recibo', 'recibos')} de ${contar(proveedores, 'proveedor', 'proveedores')} por ${montoLegible(deCentavos(total))}.`,
    `El más antiguo tiene ${contar(diasDesde(masViejo, hoy), 'día', 'días')}.`,
    ...(conCredito ? ['Sin factura a nombre y NIT de la empresa no hay crédito fiscal.'] : []),
  ].join(' ');
  return { codigo: 'recibos_sin_factura', mensaje, cantidad: recibos.length };
}

function preguntarPorLosSinNit(cantidad: number): AvisoDeRecibos {
  const sujeto = cantidad === 1 ? '1 recibo es de un proveedor' : `${cantidad} recibos son de proveedores`;
  return {
    codigo: 'recibos_de_proveedores_sin_nit',
    mensaje: `${sujeto} sin NIT. Pregunte a su contador si corresponde factura especial.`,
    cantidad,
  };
}

/** Los avisos de la revisión del mes sobre los recibos sin factura (nunca impiden declarar). */
export function avisosDeRecibosSinFactura(
  recibos: readonly ReciboSinFactura[],
  { hoy, conCredito }: { hoy: string; conCredito: boolean },
): AvisoDeRecibos[] {
  const conNit = recibos.filter((recibo) => recibo.nit !== null);
  const sinNit = recibos.length - conNit.length;
  return [
    ...(conNit.length > 0 ? [pedirFacturas(conNit, hoy, conCredito)] : []),
    ...(sinNit > 0 ? [preguntarPorLosSinNit(sinNit)] : []),
  ];
}
