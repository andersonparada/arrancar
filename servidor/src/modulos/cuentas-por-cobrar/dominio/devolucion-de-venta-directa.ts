import type { PagoPorAnular } from './anulacion-de-venta.js';
import { DatosDeDevolucionIncompletos, DevolucionPorBancoNoDisponible } from './errores-de-devolucion-de-caja.js';
import type { MedioDeRegreso } from './medios-de-regreso.js';

export { MEDIOS_DE_REGRESO, type MedioDeRegreso } from './medios-de-regreso.js';

/** Los que no bajan el dinero guardado: piden referencia, otra autorización y no hay con Bancos. */
const POR_OTRO_MEDIO: readonly MedioDeRegreso[] = ['transferencia', 'tarjeta', 'cheque_de_la_empresa', 'otro'];

export interface ParteDeDevolucion {
  pagoId: string;
  devueltoCon: MedioDeRegreso;
  referencia?: string | null | undefined;
}

export interface DevolucionPedida {
  recibio?: string | null | undefined;
  partes?: ParteDeDevolucion[] | undefined;
}

export interface ParteRevisada {
  pagoId: string;
  montoCentavos: number;
  esEfectivo: boolean;
  devueltoCon: MedioDeRegreso;
  referencia: string | null;
}

export interface DevolucionRevisada {
  recibio: string | null;
  partes: ParteRevisada[];
}

const limpio = (texto: string | null | undefined) => texto?.trim() || null;

function revisarParte(pago: PagoPorAnular, parte: ParteDeDevolucion, conBancos: boolean): ParteRevisada {
  const { devueltoCon } = parte;
  if (devueltoCon === 'mismo_cheque' && !pago.esCheque) {
    throw new DatosDeDevolucionIncompletos('«Su mismo cheque» solo vale para un pago con cheque.');
  }
  const porOtroMedio = POR_OTRO_MEDIO.includes(devueltoCon);
  if (porOtroMedio && conBancos) throw new DevolucionPorBancoNoDisponible();
  const referencia = porOtroMedio ? limpio(parte.referencia) : null;
  if (porOtroMedio && !referencia) {
    throw new DatosDeDevolucionIncompletos('Anote la referencia de la devolución que no es en efectivo.');
  }
  const { id: pagoId, montoCentavos, esEfectivo } = pago;
  return { pagoId, montoCentavos, esEfectivo, devueltoCon, referencia };
}

/**
 * Se contesta por pago: cada pago que sigue vigente dice con qué se regresó.
 * @throws DatosDeDevolucionIncompletos o DevolucionPorBancoNoDisponible.
 */
export function revisarDevolucion(
  pagos: readonly PagoPorAnular[],
  pedida: DevolucionPedida | null | undefined,
  conBancos: boolean,
): DevolucionRevisada {
  const partes = pedida?.partes ?? [];
  const porPago = new Map(partes.map((parte) => [parte.pagoId, parte]));
  if (porPago.size !== partes.length || partes.length !== pagos.length) {
    throw new DatosDeDevolucionIncompletos('Diga con qué se regresó cada pago de la venta.');
  }
  const revisadas = pagos.map((pago) => {
    const parte = porPago.get(pago.id);
    if (!parte) throw new DatosDeDevolucionIncompletos('Diga con qué se regresó cada pago de la venta.');
    return revisarParte(pago, parte, conBancos);
  });
  const recibio = limpio(pedida?.recibio);
  if (!recibio && revisadas.some((parte) => parte.devueltoCon !== 'no_se_cobro')) {
    throw new DatosDeDevolucionIncompletos('Anote quién recibió el dinero de vuelta.');
  }
  return { recibio, partes: revisadas };
}

/** Si al menos una parte salió con otro medio, ese manda para toda la anulación. */
export const accionDeLaDevolucion = ({ partes }: DevolucionRevisada) =>
  partes.some((parte) => POR_OTRO_MEDIO.includes(parte.devueltoCon)) ? 'devolver_otro_medio' : 'anular_venta';

export const diceQueNoSeCobro = ({ partes }: DevolucionRevisada) =>
  partes.some((parte) => parte.devueltoCon === 'no_se_cobro');
