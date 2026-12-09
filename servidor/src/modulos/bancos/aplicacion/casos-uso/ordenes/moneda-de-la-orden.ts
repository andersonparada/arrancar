import type { MonedaDeLaOrden, MonedaDelMovimiento } from '../../../../core/contratos/bancos.contratos.js';
import { MONEDA_BASE } from '../../../../core/monedas/dominio/moneda.js';
import { aCentavos } from '../../../dominio/centavos.js';
import type { ConversionAcordada } from '../../dto/movimiento.dto.js';

/**
 * Lo que la orden dice de la moneda, en la forma de la solicitud: sin `monedaEsperada` se espera quetzales, así un módulo
 * que no conoce Multimoneda nunca registra en una cuenta extranjera sin saberlo (§7.2 punto 6).
 */
export function monedaDeLaOrden(datos: MonedaDeLaOrden): {
  monedaEsperada: string;
  acordado: ConversionAcordada;
  confirmarTipoAnterior?: boolean;
} {
  return {
    ...(datos.confirmarTipoAnterior ? { confirmarTipoAnterior: true } : {}),
    monedaEsperada: datos.monedaEsperada ?? MONEDA_BASE,
    acordado: { tipoDeCambio: datos.tipoDeCambio, montoEnQuetzalesCentavos: datos.montoEnQuetzalesCentavos },
  };
}

/** La moneda con que quedó el movimiento, para la respuesta de la orden. */
export function monedaDelMovimientoDe(movimiento: {
  moneda: string;
  tipoDeCambio: string;
  montoEnQuetzales: string;
}): MonedaDelMovimiento {
  return {
    moneda: movimiento.moneda,
    tipoDeCambio: movimiento.tipoDeCambio,
    montoEnQuetzalesCentavos: aCentavos(movimiento.montoEnQuetzales),
  };
}
