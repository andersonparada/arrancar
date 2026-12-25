import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DeclaracionDeIgss, PagoDeIsrRetenido } from '../../dominio/declaraciones/datos-de-declaracion.js';
import type { declaracionesDeIgss } from './declaraciones-de-igss.tablas.js';
import type { pagosDeIsrRetenido } from './pagos-de-isr-retenido.tablas.js';

type FilaDeDeclaracion = typeof declaracionesDeIgss.$inferSelect;
type FilaDePagoDeIsr = typeof pagosDeIsrRetenido.$inferSelect;

const centavosONulo = (texto: string | null): number | null => (texto === null ? null : aCentavos(texto));

/** Lo de la cuota mínima y la boleta del portal (PL-IGSS-MIN). */
function cuotaMinimaDe(fila: FilaDeDeclaracion) {
  return {
    ajusteEstimadoCentavos: centavosONulo(fila.ajusteEstimado),
    ajusteMaximoCentavos: centavosONulo(fila.ajusteMaximo),
    ajusteCentavos: aCentavos(fila.ajuste),
    ajusteDeProduccionCentavos: aCentavos(fila.ajusteDeProduccion),
    boletaCentavos: centavosONulo(fila.totalDeLaBoleta),
    recargosCentavos: aCentavos(fila.recargos),
    recargosPagadosCentavos: centavosONulo(fila.recargosPagados),
    motivoDelAjuste: fila.motivoDelAjuste,
  };
}

export function declaracionDeIgss(fila: FilaDeDeclaracion): DeclaracionDeIgss {
  return {
    id: fila.id,
    mes: fila.mes,
    estado: fila.estado,
    trabajadores: fila.trabajadores,
    baseCentavos: aCentavos(fila.base),
    laboralCentavos: aCentavos(fila.laboral),
    patronalCentavos: aCentavos(fila.patronal),
    irtraCentavos: aCentavos(fila.irtra),
    intecapCentavos: aCentavos(fila.intecap),
    totalCentavos: aCentavos(fila.total) + aCentavos(fila.ajuste),
    ...cuotaMinimaDe(fila),
    numeroDePlanillaIgss: fila.numeroDePlanillaIgss,
    fechaDePresentacion: fila.fechaDePresentacion,
    pagoMovimientoId: fila.pagoMovimientoId,
    fechaDePago: fila.fechaDePago,
    observaciones: fila.observaciones,
    fechaDeAnulacion: fila.fechaDeAnulacion,
    motivoDeAnulacion: fila.motivoDeAnulacion,
  };
}

export function pagoDeIsrRetenido(fila: FilaDePagoDeIsr): PagoDeIsrRetenido {
  return {
    id: fila.id,
    mes: fila.mes,
    montoCentavos: aCentavos(fila.monto),
    fecha: fila.fecha,
    movimientoId: fila.movimientoId,
    estado: fila.estado,
    fechaDeAnulacion: fila.fechaDeAnulacion,
    motivoDeAnulacion: fila.motivoDeAnulacion,
  };
}
