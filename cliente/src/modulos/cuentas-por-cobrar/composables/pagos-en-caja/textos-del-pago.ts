import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ResumenDelPago } from './edicion-de-pago';
import type { ReciboDeCobro } from '../../servicios/tipos-de-cobros';

export const NOMBRES_DE_CLASE_DE_RECIBO = {
  cobro: 'Factura (recibo de cobro)',
  pago_de_control: 'Comprobante de control (recibo de pago)',
} as const;

export const PREGUNTA_DE_CLASE_DE_RECIBO = '¿Qué documento entregará por la venta?';
export const AYUDA_DE_CLASE_DE_RECIBO = 'El recibo no sustituye la factura cuando la ley la exige.';

const enQuetzales = (centavos: number): string => formatearMonto(centavosATexto(centavos));

/** Lo que va a pasar, para leerlo antes de registrar el pago. */
export function confirmacionDelPago(
  resumen: ResumenDelPago,
  { cliente, medio }: { cliente: string; medio: string },
): string {
  const lineas = [`Cliente: ${cliente}.`, `Entran a la caja ${enQuetzales(resumen.recibidoCentavos)} (${medio}).`];
  if (resumen.abonados > 0) {
    const cuantos = resumen.abonados === 1 ? '1 documento' : `${resumen.abonados} documentos`;
    lineas.push(`Se abonan ${enQuetzales(resumen.abonadoCentavos)} a ${cuantos}.`);
  }
  if (resumen.esAnticipo) lineas.push('Es un anticipo: no abona ningún documento y queda a favor del cliente.');
  else if (resumen.sobranteCentavos > 0)
    lineas.push(`Quedan ${enQuetzales(resumen.sobranteCentavos)} a favor del cliente.`);
  lineas.push(
    resumen.recibos > 1 ? 'Salen dos recibos (cobro y pago), que se imprimen juntos.' : 'Sale un recibo para imprimir.',
  );
  return lineas.join('\n');
}

export interface PagoDelTurno {
  cobroId: string;
  clienteNombre: string;
  numeros: string;
  montoCentavos: number;
  anulado: boolean;
}

/** Los recibos de un turno juntados por pago: los dos de un grupo son un solo renglón. */
export function pagosDelTurno(recibos: ReciboDeCobro[]): PagoDelTurno[] {
  const grupos = new Map<string, ReciboDeCobro[]>();
  for (const recibo of recibos) {
    const clave = recibo.grupoDePagoId ?? recibo.cobroId;
    grupos.set(clave, [...(grupos.get(clave) ?? []), recibo]);
  }
  return [...grupos.values()].map((grupo) => ({
    cobroId: grupo[0]!.cobroId,
    clienteNombre: grupo[0]!.clienteNombre,
    numeros: grupo.map(({ numeroImpreso }) => numeroImpreso ?? 's/n').join(' y '),
    montoCentavos: grupo.reduce((total, { monto }) => total + Math.round(Number(monto) * 100), 0),
    anulado: grupo.every(({ estado }) => estado !== 'vigente'),
  }));
}

/** Lo que se anuncia al buscar un cliente. */
export const textoDeClientesEncontrados = (cuantos: number): string =>
  cuantos === 1 ? '1 cliente encontrado' : `${cuantos} clientes encontrados`;
