import { copiarConversion } from './conversion-de-movimiento.js';
import type { VinculosDeUnMovimiento } from './nuevo-movimiento.js';
import type { DatosDeMovimiento, PropiedadesDeMovimiento } from './propiedades-de-movimiento.js';

/** Lo que cambia el inverso de una partida de la carga inicial: otro concepto y, en el depósito, el pagador. */
export interface CambiosDelInverso {
  conceptoId: string;
  beneficiario: string | null;
}

/** El inverso sigue a su original: lo enlaza, hereda su transferencia y deshace el mismo valor en quetzales (V-9). */
export function vinculosDelInverso(original: Readonly<PropiedadesDeMovimiento>): VinculosDeUnMovimiento {
  return {
    revierteAId: original.id.valor,
    transferenciaId: original.transferenciaId,
    conversion: copiarConversion(original),
  };
}

const referenciaDeLaReversion = ({ referencia, fecha }: Readonly<PropiedadesDeMovimiento>): string => {
  const limpia = referencia?.trim();
  return limpia ? `Reversión de ${limpia}` : `Reversión de movimiento del ${fecha}`;
};

/** Los datos del movimiento contrario: crédito ↔ débito, mismo monto, en la fecha dada; `cambios` cambia concepto y beneficiario. */
export function datosDelInverso(
  original: Readonly<PropiedadesDeMovimiento>,
  fecha: string,
  cambios?: CambiosDelInverso,
): DatosDeMovimiento {
  return {
    cuentaBancariaId: original.cuentaBancariaId,
    tipo: original.tipo === 'credito' ? 'debito' : 'credito',
    fecha,
    monto: original.monto,
    saldoInicial: false,
    referencia: referenciaDeLaReversion(original),
    beneficiario: cambios ? cambios.beneficiario : original.beneficiario,
    observaciones: original.observaciones,
    conceptoId: cambios?.conceptoId ?? original.conceptoId,
    terceroId: original.terceroId,
  };
}
