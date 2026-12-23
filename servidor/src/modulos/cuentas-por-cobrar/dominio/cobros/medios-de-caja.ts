import { DatoDeCobroFaltante } from './errores-de-cobros.js';
import { MedioNoAdmitidoEnElPago } from './errores-de-pagos-en-caja.js';
import type { DatosDelMedio, MedioDeCobro } from './medios-del-cobro.js';

/** El medio de pago de la empresa con que se recibe el dinero en la caja. */
export interface MedioDeCajaParaCobrar {
  id: string;
  nombre: string;
  claveDeSistema: MedioDeCobro | null;
  esEfectivo: boolean;
  pideReferencia: boolean;
  activo: boolean;
}

/**
 * Con qué medio de cobro queda lo recibido: los cuatro de sistema, y un medio propio solo si es efectivo (de los
 * demás no se sabe a dónde va el dinero). `null` si no se puede cobrar con él.
 */
export function medioDeCobroDe(
  medio: Pick<MedioDeCajaParaCobrar, 'claveDeSistema' | 'esEfectivo'>,
): MedioDeCobro | null {
  return medio.claveDeSistema ?? (medio.esEfectivo ? 'efectivo' : null);
}

const limpio = (texto: string | undefined): string | null => texto?.trim() || null;

/** La referencia si el medio la pide (también en efectivo) y el banco del cheque. @throws DatoDeCobroFaltante */
function exigirRespaldo(medio: MedioDeCajaParaCobrar, datos: DatosDelMedio): void {
  if ((medio.pideReferencia || datos.medio === 'cheque') && datos.referencia === null) {
    const cual = datos.medio === 'efectivo' ? '' : ' del cheque o de la boleta';
    throw new DatoDeCobroFaltante('referencia', `Escriba el número de referencia${cual}.`);
  }
  if (datos.medio === 'cheque' && datos.bancoDelCheque === null) {
    throw new DatoDeCobroFaltante('bancoDelCheque', 'Escriba el banco del cheque.');
  }
}

/**
 * El medio de un pago en caja con su referencia y, en un cheque, su banco.
 * @throws MedioNoAdmitidoEnElPago, DatoDeCobroFaltante
 */
export function datosDelMedioDeCaja(
  medio: MedioDeCajaParaCobrar | null,
  { referencia, bancoDelCheque }: { referencia?: string | undefined; bancoDelCheque?: string | undefined },
): DatosDelMedio & { medio: MedioDeCobro } {
  if (!medio?.activo) throw new MedioNoAdmitidoEnElPago('El medio de pago no existe o está inactivo.');
  const tipo = medioDeCobroDe(medio);
  if (tipo === null) throw new MedioNoAdmitidoEnElPago(`No se puede cobrar con «${medio.nombre}».`);
  const datos = { medio: tipo, referencia: limpio(referencia), bancoDelCheque: limpio(bancoDelCheque) };
  exigirRespaldo(medio, datos);
  return { ...datos, bancoDelCheque: tipo === 'cheque' ? datos.bancoDelCheque : null };
}
